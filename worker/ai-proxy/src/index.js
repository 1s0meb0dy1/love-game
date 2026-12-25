// ASK ME — проксі ШІ-підказок на Cloudflare Workers.
// Ключ Gemini зберігається тут як секрет (wrangler secret put GEMINI_API_KEY) і ніколи не потрапляє в браузер.
// Відповідь іде потоком (text/plain), тож гравець бачить текст за ~1 с. Порядок: моделі з GEMINI_MODELS → Groq (якщо задано
// GROQ_API_KEY) → Workers AI (прив'язка AI) → Pollinations (якщо задано POLLINATIONS_KEY) → кеш попередніх відповідей на це ж питання. Вміст запитів не логуються.
import { buildPrompt, cleanAiRequest } from '../../../src/ai/prompts.js';

const DEFAULT_MODELS = 'gemini-3.5-flash-lite';
const DEFAULT_GROQ = 'openai/gpt-oss-120b';
const DEFAULT_WORKERS_AI = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const HEDGE_MS = 2500;        // якщо модель стільки мовчить, паралельно питаємо наступну, а цю не обриваємо: відповідає перша, що озветься
const SILENT_MS = 5000;       // модель, що мовчить довше, вважаємо збійною й на 20 с ставимо в кінець черги
const DEADLINE_MS = 9000;     // за цей час проксі має почати відповідь (браузер чекає 12 с), інакше віддає кеш
const TOTAL_MS = 30000;       // стеля на одну модель
const MAX_BODY = 8192;        // найбільше тіло запиту в байтах: справжній запит гри значно коротший
const CACHE_SLOTS = 4;        // скільки різних відповідей на одне питання тримаємо про запас

const corsHeaders = (origin, env) => {
  const allowed = String(env.ALLOWED_ORIGINS || 'https://1s0meb0dy1.github.io').split(',').map(s => s.trim()).filter(Boolean);
  const ok = allowed.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin || '');
  return ok ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' } : null;
};

const sha = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
// у ключ входить усе, що потрапляє в промпт (разом із темою й кількістю гравців), інакше чужий запит з іншою темою підмінив би
// запасну відповідь для всіх; JSON, а не join('|'), щоб символ «|» у тексті не зліпив два різні запити в один ключ
const cacheKey = (r) => sha(JSON.stringify([r.type, r.lang, r.question, r.text, r.to, r.category, r.players]));
const cacheUrl = (key, slot) => `https://askme-ai-cache.invalid/${key}/${slot}`;

// один виклик Gemini у потоковому режимі -> ReadableStream чистого тексту (або виняток, якщо модель не відповіла вчасно)
// maxOutputTokens із запасом: «роздуми» моделі теж витрачають токени, без нього відповідь буває порожньою
const geminiStream = async (env, model, p, signal) => {
  const body = { systemInstruction: { parts: [{ text: p.system }] }, contents: [{ role: 'user', parts: [{ text: p.user }] }], generationConfig: { maxOutputTokens: p.maxTokens + 1024, thinkingConfig: { thinkingLevel: 'minimal' } },
    safetySettings: ['HARM_CATEGORY_HARASSMENT', 'HARM_CATEGORY_HATE_SPEECH', 'HARM_CATEGORY_SEXUALLY_EXPLICIT', 'HARM_CATEGORY_DANGEROUS_CONTENT'].map(category => ({ category, threshold: 'BLOCK_ONLY_HIGH' })) };
  const call = (b) => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': String(env.GEMINI_API_KEY).trim() }, body: JSON.stringify(b), signal });
  let res = await call(body);
  if (res.status === 400) { delete body.generationConfig.thinkingConfig; res = await call(body); } // модель без thinkingLevel
  if (!res.ok || !res.body) { let why = ''; try { const t = await res.text(); const m = t.match(/"message"\s*:\s*"([^"]{0,120})/); why = ' ' + (m ? m[1] : t.slice(0, 80)); } catch (e) {} throw new Error('gemini ' + res.status + why.slice(0, 90)); }
  const info = { why: '' }; // причина порожньої відповіді (finishReason / blockReason) — для X-AI-Fail
  const out = sseToText(res.body, (j) => { const c = j && j.candidates && j.candidates[0]; const r = (c && c.finishReason) || (j && j.promptFeedback && j.promptFeedback.blockReason); if (r) info.why = r; return (c && c.content && c.content.parts || []).filter(x => !x.thought).map(x => x.text || '').join(''); });
  out.info = info; return out;
};

// OpenAI-сумісний потік (Groq, Pollinations): data: {choices:[{delta:{content}}]}
const openAiStream = async (label, url, key, body, signal) => {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + String(key).trim() }, signal, body: JSON.stringify({ ...body, stream: true }) });
  if (!res.ok || !res.body) { let why = ''; try { const m = (await res.text()).match(/"message"\s*:\s*"([^"]{0,100})/); if (m) why = ' ' + m[1]; } catch (e) {} throw new Error(label + ' ' + res.status + why); }
  return sseToText(res.body, (j) => (j && j.choices && j.choices[0] && j.choices[0].delta && j.choices[0].delta.content) || '');
};
const chat = (p) => [{ role: 'system', content: p.system }, { role: 'user', content: p.user }];

// Groq: безкоштовний ключ (console.groq.com), дуже швидкі відкриті моделі, зокрема gpt-oss від OpenAI
const groqStream = (env, p, signal) => {
  if (!env.GROQ_API_KEY) throw new Error('no key');
  const model = env.GROQ_MODEL || DEFAULT_GROQ;
  return openAiStream('groq', 'https://api.groq.com/openai/v1/chat/completions', env.GROQ_API_KEY, { model, max_tokens: p.maxTokens + 600, messages: chat(p), ...(/gpt-oss/.test(model) ? { reasoning_effort: 'low', include_reasoning: false } : {}) }, signal);
};

// Workers AI: вбудований у Cloudflare, без ключа (прив'язка [ai] у wrangler.toml), безкоштовна денна квота
const workersAiStream = async (env, p) => {
  if (!env.AI) throw new Error('no binding');
  const stream = await env.AI.run(env.WORKERS_AI_MODEL || DEFAULT_WORKERS_AI, { messages: chat(p), max_tokens: p.maxTokens + 400, stream: true });
  return sseToText(stream, (j) => (j && typeof j.response === 'string' ? j.response : ''));
};

const pollinationsStream = (env, p, signal) => {
  if (!env.POLLINATIONS_KEY) throw new Error('no key');
  return openAiStream('pollinations', 'https://gen.pollinations.ai/v1/chat/completions', env.POLLINATIONS_KEY, { model: 'openai', max_tokens: p.maxTokens + 600, messages: chat(p) }, signal);
};

// «Запобіжник»: сервіс, що вичерпав ліміт або зламався, якийсь час не пробуємо першим — наступні запити одразу йдуть
// до живого. Пам'ять живе в екземплярі воркера (секунди–хвилини), цього досить, щоб не витрачати час на мертві сервіси.
export const cooldown = new Map();
const pauseFor = (msg) => {
  const code = Number((String(msg).match(/\b([45]\d\d)\b/) || [])[1]);
  if (code === 429 || code === 402 || /quota|rate|limit|exhaust/i.test(msg)) return 60000; // ліміт — хвилину
  if (code === 401 || code === 403) return 600000;                                          // ключ не підходить — 10 хв
  if (/no key|no binding/.test(msg)) return 0;                                              // не налаштовано — пропуск і так миттєвий
  return 20000;                                                                             // збій чи мовчання — 20 с
};
const byHealth = (chain, now) => chain.map((c, i) => [c, (cooldown.get(c[0]) || 0) > now ? 1 : 0, i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(x => x[0]);

// SSE (data: {...}) -> потік тексту. Google розділяє рядки \r\n, тому ділимо по /\r?\n/ і дочитуємо хвіст у flush
const sseToText = (body, pickText) => {
  const dec = new TextDecoder(); const enc = new TextEncoder(); let buf = '';
  const emit = (l, ctl) => { const m = l.match(/^data:\s*(.*)$/); if (!m || m[1] === '[DONE]') return; try { const t = pickText(JSON.parse(m[1])); if (t) ctl.enqueue(enc.encode(t)); } catch (e) {} };
  return body.pipeThrough(new TransformStream({
    transform(chunk, ctl) { buf += dec.decode(chunk, { stream: true }); const lines = buf.split(/\r?\n/); buf = lines.pop(); for (const l of lines) emit(l, ctl); },
    flush(ctl) { buf += dec.decode(); if (buf) emit(buf, ctl); },
  }));
};

// тіло запиту з обмеженням розміру: читаємо потоком і зупиняємось, щойно ліміт перевищено (Content-Length може брехати)
const readBody = async (request) => {
  if (Number(request.headers.get('Content-Length')) > MAX_BODY) return null;
  if (!request.body) return '';
  const reader = request.body.getReader(); const dec = new TextDecoder(); let size = 0, text = '';
  for (;;) {
    const { done, value } = await reader.read(); if (done) return text + dec.decode();
    size += value.length; if (size > MAX_BODY) { reader.cancel().catch(() => {}); return null; }
    text += dec.decode(value, { stream: true });
  }
};

// причина збою для X-AI-Fail. Заголовок бачить будь-хто, тому назовні йдуть лише код і коротка мітка, а не текст помилки сервісу
const failCode = (msg) => {
  const code = (msg.match(/\b[45]\d\d\b/) || [''])[0];
  const why = /api key|unauthor|permission/i.test(msg) ? 'bad-key' : /quota|rate.?limit|exhaust/i.test(msg) ? 'quota' : /location|region/i.test(msg) ? 'region'
    : /no key|no binding/.test(msg) ? 'off' : /timeout|abort/i.test(msg) ? 'timeout' : /^empty/.test(msg) ? 'empty' : '';
  return [code, why].filter(Boolean).join(' ') || 'error';
};

// чекаємо перший непорожній шматок: порожня відповідь — виняток, і беремо наступну модель
const withFirstChunk = async (stream) => {
  const reader = stream.getReader(); const first = await reader.read();
  if (first.done || !first.value || !first.value.length) throw new Error('empty' + (stream.info && stream.info.why ? ' ' + stream.info.why : ''));
  return new ReadableStream({ start(ctl) { ctl.enqueue(first.value); }, async pull(ctl) { const r = await reader.read(); if (r.done) ctl.close(); else ctl.enqueue(r.value); }, cancel() { return reader.cancel(); } });
};

// Перегони зі зсувом: помилка — одразу наступна модель, мовчання HEDGE_MS — наступна паралельно з цією. Перший, хто дав текст, перемагає,
// решту обриваємо. Повертає { label, stream, ac } або null, якщо до deadline не відповів ніхто; причини збоїв додає у fails.
const raceChain = (chain, deadline, fails) => new Promise((resolve) => {
  const live = new Map(); let next = 0, done = false, hedge;
  const finish = (win) => {
    if (done) return; done = true; clearTimeout(hedge); clearTimeout(stop);
    for (const [label, { ac, at }] of live) {
      if (win && win.label === label) continue;
      if (Date.now() - at >= SILENT_MS) cooldown.set(label, Date.now() + pauseFor('timeout'));
      fails.push(label + ':timeout'); ac.abort();
    }
    resolve(win);
  };
  const stop = setTimeout(() => finish(null), deadline - Date.now()); // страхує й від сервісу, що не реагує на abort
  const startNext = () => {
    clearTimeout(hedge); if (done) return;
    if (next >= chain.length) { if (!live.size) finish(null); return; }
    const [label, attempt] = chain[next++]; const ac = new AbortController(); live.set(label, { ac, at: Date.now() });
    hedge = setTimeout(startNext, HEDGE_MS);
    (async () => withFirstChunk(await attempt(ac.signal)))().then((stream) => {
      if (done) { stream.cancel().catch(() => {}); return; }
      cooldown.delete(label); finish({ label, stream, ac });
    }, (e) => {
      if (done) return;
      live.delete(label); ac.abort(); const msg = String(e && e.message || e);
      const pause = pauseFor(msg); if (pause) cooldown.set(label, Date.now() + pause);
      fails.push(label + ':' + failCode(msg)); startNext();
    });
  };
  startNext();
});

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get('Origin') || '';
    const cors = corsHeaders(origin, env);
    if (request.method === 'OPTIONS') return new Response(null, { status: cors ? 204 : 403, headers: cors || {} });
    if (!cors) return new Response('forbidden', { status: 403 });
    if (request.method !== 'POST') return new Response('method', { status: 405, headers: cors });
    if (env.RATE_LIMITER) { const { success } = await env.RATE_LIMITER.limit({ key: request.headers.get('CF-Connecting-IP') || 'x' }); if (!success) return new Response('rate', { status: 429, headers: { ...cors, 'Retry-After': '10' } }); }
    const raw = await readBody(request).catch(() => '');
    if (raw === null) return new Response('too large', { status: 413, headers: cors });
    let req; try { req = cleanAiRequest(JSON.parse(raw)); } catch (e) { req = null; }
    if (!req) return new Response('bad request', { status: 400, headers: cors });
    const p = buildPrompt(req);
    const key = await cacheKey(req);
    const headers = { ...cors, 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };

    const models = String(env.GEMINI_MODELS || DEFAULT_MODELS).split(',').map(s => s.trim()).filter(Boolean);
    const gemini = env.GEMINI_API_KEY ? models.map(m => [m, (signal) => geminiStream(env, m, p, signal)]) : [];
    // запасні безкоштовні ШІ: пропускаються без затримки, якщо ключа чи прив'язки немає
    const chain = [...gemini, ['groq', (signal) => groqStream(env, p, signal)], ['workers-ai', () => workersAiStream(env, p)], ['pollinations', (signal) => pollinationsStream(env, p, signal)]];
    const started = Date.now();
    const fails = []; // коди помилок без вмісту запиту — для заголовка X-AI-Fail (діагностика)
    const win = await raceChain(byHealth(chain, started), started + DEADLINE_MS, fails);
    if (win) {
      const kill = setTimeout(() => win.ac.abort(), TOTAL_MS);
      const [toClient, toCache] = win.stream.tee();
      // повну відповідь кладемо в кеш (випадковий слот) — запас на випадок, коли всі моделі недоступні
      ctx.waitUntil(new Response(toCache).text().then(t => { if (t.trim().length > 20) return caches.default.put(cacheUrl(key, Math.floor(Math.random() * CACHE_SLOTS)), new Response(t, { headers: { 'Cache-Control': 'max-age=2592000' } })); }).catch(() => {}).finally(() => clearTimeout(kill)));
      // X-AI-Fail і при успіху: видно, які моделі пропущено й чому
      return new Response(toClient, { headers: { ...headers, 'X-AI-Source': 'live', 'X-AI-Model': win.label, ...(fails.length ? { 'X-AI-Fail': fails.join('; ').slice(0, 700) } : {}) } });
    }
    const off = Math.floor(Math.random() * CACHE_SLOTS); // зсув один на весь цикл, інакше слоти перевіряються не всі
    for (let i = 0; i < CACHE_SLOTS; i++) { const hit = await caches.default.match(cacheUrl(key, (i + off) % CACHE_SLOTS)); if (hit) return new Response(hit.body, { headers: { ...headers, 'X-AI-Source': 'cache' } }); }
    return new Response('unavailable', { status: 503, headers: { ...cors, 'X-AI-Fail': fails.join('; ').slice(0, 700), 'Access-Control-Expose-Headers': 'X-AI-Fail' } });
  },
};
