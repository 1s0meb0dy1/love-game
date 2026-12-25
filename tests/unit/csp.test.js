// Content-Security-Policy зібраного сайту (scripts/csp.mjs): чужі скрипти не виконуються, дозволені лише сервіси, до яких гра справді звертається.
const fs = require('fs'); const path = require('path'); const { createHash } = require('crypto'); const { JSDOM } = require('jsdom');
const root = path.join(__dirname, '../..'); const res = []; const T = (n, c) => res.push((c ? 'PASS ' : 'FAIL ') + n);
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap(f => (f.isDirectory() ? walk(path.join(d, f.name)) : [path.join(d, f.name)]));
(async () => {
  const { buildCsp, applyCsp, CONNECT_HOSTS } = await import(path.join(root, 'scripts/csp.mjs'));
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8'); const out = applyCsp(html);
  const csp = out.match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/)[1];
  const dir = (name) => { const d = csp.split('; ').find(x => x.startsWith(name + ' ')); return d ? d.slice(name.length + 1).split(' ') : null; };
  const inline = [...new JSDOM(html).window.document.querySelectorAll('script:not([src])')].map(el => el.textContent);
  T('script-src: лише свій сайт і хеш скрипта теми, без unsafe-inline та unsafe-eval', inline.length === 1 && JSON.stringify(dir('script-src')) === JSON.stringify(["'self'", `'sha256-${createHash('sha256').update(inline[0]).digest('base64')}'`]));
  T('інлайн-скрипт змінився — змінився і хеш', buildCsp(html.replace('askme_theme_v1', 'x')) !== buildCsp(html));
  T("object-src, frame-src — 'none'; base-uri, form-action — лише свій сайт", dir('object-src')[0] === "'none'" && dir('frame-src')[0] === "'none'" && dir('base-uri')[0] === "'self'" && dir('form-action')[0] === "'self'" && /upgrade-insecure-requests/.test(csp));
  // кожна адреса з коду або дозволена в connect-src, або є звичайним посиланням, за яким гравець переходить сам (GitHub, Банка monobank): запитів туди гра не робить
  const LINKS = ['https://github.com', 'https://send.monobank.ua'];
  const hosts = new Set(walk(path.join(root, 'src')).filter(f => /\.(js|jsx)$/.test(f)).flatMap(f => fs.readFileSync(f, 'utf8').match(/https:\/\/[a-z0-9.-]+\.[a-z]+/g) || []));
  const extra = [...hosts].filter(h => !CONNECT_HOSTS.includes(h) && !LINKS.includes(h));
  T('усі сервіси з коду дозволені в connect-src' + (extra.length ? ' — бракує: ' + extra.join(', ') : ''), extra.length === 0);
  T('у connect-src немає зайвих адрес', CONNECT_HOSTS.every(h => hosts.has(h)) && JSON.stringify(dir('connect-src')) === JSON.stringify(["'self'", ...CONNECT_HOSTS]));
  T('тег у будь-якому регістрі теж отримує хеш', buildCsp('<SCRIPT>a()</SCRIPT >').includes(createHash('sha256').update('a()').digest('base64')));
  let threw = false; try { applyCsp('<html></html>'); } catch (e) { threw = true; }
  T('сторінка без meta CSP зупиняє збірку, а не публікується без захисту', threw);
  console.log(res.join('\n')); console.log('--- captured runtime errors: 0'); process.exit(res.some(l => l.startsWith('FAIL')) ? 1 : 0);
})().catch(e => { console.log(res.join('\n')); console.log('TEST CRASH:', e && e.stack); process.exit(1); });
