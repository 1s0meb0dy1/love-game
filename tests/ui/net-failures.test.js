// Збої мережі не повинні псувати дані й брехати гравцеві: невдале видалення, вхід власника без зв'язку, порожня відповідь бази,
// продовження збереженої партії, коли кімната не відповідає, і переклад питань, який база не прийняла.
const makeEnv = require('../harness.js');
const assert = require('node:assert/strict');
const KEY = 'AAAAAAAAAAAAAAAAAAAAAA', CACHE = 'askme_offline_db_cache_v2';
const profile = (extra = {}) => ({ sessionId: 'ABCD2345', sessionKey: KEY, players: [{ id: 'p1', name: 'A', gender: 'guy' }, { id: 'p2', name: 'B', gender: 'girl' }], archivedIds: [], disabledIds: [], savedGame: null, updatedAt: 1, joinAt: Date.now(), ...extra });
const open = (p, prepare = () => {}) => {
  const E = makeEnv(); E.w.scrollTo = () => {}; E.w.localStorage.setItem('askme_device_profile_v4', JSON.stringify(p));
  const hook = 'if (PUBLIC_SCREENS.includes(screen)) {'; assert(E.code.includes(hook));
  E.code = E.code.replace(hook, 'globalThis.__t = { profile, setProfile, db, adminPinError, setAdminForm, handleUnlockAdmin, handleDeleteMyData, handleResumeSavedGame, handleTranslateAll }; ' + hook);
  E.code += ';globalThis.__v = { verifyAdminSecret };';
  prepare(E); E.w.eval(E.code); return E;
};
const reply = (data, status = 200) => ({ ok: status < 400, status, headers: { get: () => '"1"' }, json: async () => data, text: async () => JSON.stringify(data) });
const waitFor = async (fn, ms = 6000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (fn()) return true; } catch (e) {} await new Promise(r => setTimeout(r, 60)); } return false; };

const checks = {
  'удаление не удалось: копия в облаке цела, и сохранение в облако снова работает': async () => {
    const saves = []; let down = false;
    const E = open(profile(), (E) => { const base = E.w.fetch; E.w.fetch = async (url, o = {}) => {
      const u = String(url); if (!/\/(sessions|live)\//.test(u)) return base(url, o);
      if (down && o.method) return reply(null, 503);
      if (/\/sessions\/s_/.test(u) && o.method === 'PUT') saves.push(JSON.parse(o.body)); return reply(null); }; });
    await waitFor(() => saves.length > 0); down = true; await E.w.__t.handleDeleteMyData(); await E.sleep(200);
    assert(E.w.__t.profile, 'сессия осталась на устройстве'); assert(E.has('Не удалось удалить данные из облака'));
    down = false; const before = saves.length; E.w.__t.setProfile(p => ({ ...p, archivedIds: ['q1'], updatedAt: Date.now() }));
    assert(await waitFor(() => saves.length > before, 9000), 'после неудачного удаления изменения не сохраняются в облако'); assert(!saves.some(s => s.deleted)); return E;
  },
  'вход владельца: обрыв связи не выдаётся за неверный пароль': async () => {
    let mode = 'offline';
    const E = open(profile(), (E) => { const base = E.w.fetch; E.w.fetch = async (url, o) => {
      if (!String(url).includes('signInWithPassword')) return base(url, o);
      if (mode === 'offline') throw new TypeError('Failed to fetch'); return reply({ error: { message: 'INVALID_LOGIN_CREDENTIALS' } }, 400); }; });
    await E.sleep(500); E.w.__t.setAdminForm({ email: 'owner@example.test', pass: 'x' }); await E.sleep(80);
    await E.w.__t.handleUnlockAdmin({ preventDefault() {} }); await E.sleep(80); assert.match(E.w.__t.adminPinError, /Нет связи/);
    mode = 'denied'; await E.w.__t.handleUnlockAdmin({ preventDefault() {} }); await E.sleep(80); assert.match(E.w.__t.adminPinError, /Неверный Email/);
    assert.equal(E.w.localStorage.getItem('askme_admin_v1'), null); return E;
  },
  'пустой ответ базы не стирает вопросы, сохранённые на устройстве': async () => {
    let cached;
    const E1 = open(profile()); await waitFor(() => E1.w.localStorage.getItem(CACHE)); cached = E1.w.localStorage.getItem(CACHE); E1.w.close(); assert(JSON.parse(cached).length > 10);
    const E = open(profile(), (E) => { E.w.localStorage.setItem(CACHE, cached); const base = E.w.fetch; E.w.fetch = async (url, o) => (String(url).includes('/questions.json') ? reply(null) : base(url, o)); });
    await E.sleep(900); assert.equal(E.w.__t.db.length, JSON.parse(cached).length); assert.equal(E.w.localStorage.getItem(CACHE), cached); return E;
  },
  'продолжение партии, когда комната не отвечает: игра идёт здесь, в комнату ничего не пишется': async () => {
    const writes = []; let ids;
    const E = open(profile(), (E) => { ids = Object.values(E.exp).slice(0, 30).map(q => q.id);
      E.w.localStorage.setItem('askme_device_profile_v4', JSON.stringify(profile({ savedGame: { questionIds: ids, currentIndex: 4, maxReachedIndex: 4, turnHistory: {} }, updatedAt: Date.now() })));
      const base = E.w.fetch; E.w.fetch = async (url, o = {}) => { if (!/\/live\//.test(String(url))) return base(url, o); if (o.method) { writes.push(o.method); return reply(null); } return reply(null, 503); }; });
    await E.sleep(1500); E.w.__t.handleResumeSavedGame(); assert(await waitFor(() => E.D.title.startsWith('Игра')), 'партия не открылась'); await E.sleep(2500);
    assert.deepEqual(writes.filter(m => m !== 'DELETE'), []); return E;
  },
  'перевод вопросов: если база не приняла запись, перевод не показывается сохранённым': async () => {
    const E = open(profile(), (E) => { E.w.localStorage.setItem('askme_auth_v2', JSON.stringify({ owner: { idToken: 'owner', refreshToken: 'r', expiresAt: Date.now() + 3600000 } }));
      const base = E.w.fetch; E.w.fetch = async (url, o = {}) => { const u = String(url);
        if (u.includes('/questions.json')) return reply({ 1: { id: 'q1', num: 1, text: 'Первый вопрос без перевода?', categoryId: 'family', level: 'Простые' } });
        if (o.method === 'PATCH') return reply({ error: 'Permission denied' }, 401);
        if (/workers\.dev|pollinations/.test(u)) return { ...reply({ text: 'Переклад' }), text: async () => 'Переклад' }; return base(url, o); }; });
    await waitFor(() => E.w.__t.db && E.w.__t.db.length === 1); await E.w.__t.handleTranslateAll(); await E.sleep(200);
    assert(!E.w.__t.db[0].cleanTextUk, 'перевод показан, хотя база его не приняла'); assert(!E.has('Перекладено')); return E;
  },
};
(async () => {
  let failed = 0; const errors = [];
  for (const [name, run] of Object.entries(checks)) {
    try { const E = await run(); errors.push(...E.errors); E.w.close(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' — ' + String(e && e.message).split('\n')[0]); }
  }
  console.log('--- captured runtime errors: ' + errors.length); errors.slice(0, 5).forEach(e => console.log(' ', e)); process.exit(failed || errors.length ? 1 : 0);
})();
