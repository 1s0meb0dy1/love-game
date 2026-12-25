// Общая среда для UI-проверок: собирает приложение из src/app.jsx и запускает его в эмуляции браузера (jsdom).
const fs = require('fs'); const path = require('path'); const { JSDOM } = require('jsdom'); const babel = require('@babel/core');
module.exports = (opts = {}) => {
  const root = path.join(__dirname, '..');
  const appSrc = fs.readFileSync(process.env.APP_JSX || path.join(root, 'src/app.jsx'), 'utf8'); // APP_JSX — запасной путь к другой версии кода (чтобы сравнить «до» и «после» правки)
  const helpers = fs.readFileSync(path.join(root, 'src/session-io.js'), 'utf8').replace(/^export /gm, '');
  // модуль локалізації src/i18n.js — вставляємо прямо в код (без `export`) і відновлюємо псевдоніми з рядка імпорту
  const withI18n = appSrc.replace(/^import \{([^}]*)\} from '\.\/i18n\.js';[ \t]*$/gm, (m, names) => {
    // англійський словник src/i18n-en.js іде першим: i18n.js імпортує його однорядковим імпортом, який тут прибирається
    const body = (fs.readFileSync(path.join(root, 'src/i18n-en.js'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'src/i18n.js'), 'utf8').replace(/^import .*$/gm, '')).replace(/^export /gm, '');
    const aliases = names.split(',').map(s => s.trim()).filter(Boolean).map(tok => { const mm = tok.match(/^(\w+)\s+as\s+(\w+)$/); return mm ? `const ${mm[2]} = ${mm[1]};` : ''; }).filter(Boolean).join(' ');
    return body + '\n' + aliases + '\n';
  });
  // тексты страниц лежат в src/content/*.js, модули режима «Правда или действие» — в src/tod/*.js(x): в сборке это обычные модули,
  // в тесте вставляем их прямо в код (без `export`) на месте однострочного импорта, в порядке импортов. Импорты внутри вставленного модуля
  // раскрываются так же (каждый файл один раз, зависимость раньше зависимого), поэтому app.jsx не обязан импортировать то, что нужно только модулю.
  const seen = new Set();
  const inline = (src, dir) => src.replace(/^import \{[^}]*\} from '(\.{1,2}\/[\w\/-]+\.jsx?)';[ \t]*$/gm, (m, rel) => {
    const file = path.resolve(dir, rel); if (!/[\\/]src[\\/](content|tod|ai|history|intro|ui)[\\/][\w-]+\.jsx?$/.test(file)) return m; // остальные импорты убираются ниже
    if (seen.has(file)) return ''; seen.add(file);
    return inline(fs.readFileSync(file, 'utf8'), path.dirname(file)).replace(/^export /gm, '');
  });
  const inlined = inline(withI18n, path.join(root, 'src'));
  const jsx = helpers + '\n' + inlined.replace(/^import .*$/gm, '').replace(/^const ReactDOM = \{ \.\.\.ReactDOMAll, createRoot \};$/m, '');
  // compact: false — код больше 500 КБ Babel иначе сжимает в одну строку, и проверки, которые подменяют кусок кода по тексту, перестают его находить
  const code = (module.exports.__cache = module.exports.__cache && module.exports.__cache.jsx === jsx ? module.exports.__cache : { jsx, code: babel.transformSync(jsx, { compact: false, presets: [['@babel/preset-react', { runtime: 'classic' }]] }).code }).code;
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8') + '\n<style>' + fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8') + '</style>';
  const exp = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/questions.json'), 'utf8'));
  // opts.bigDb = N — раздуть базу вопросов копиями до N штук (как настоящая база: ~1800 вопросов, чтобы проверить длинные колоды)
  if (opts.bigDb) { const base = Object.values(exp); for (let i = Object.keys(exp).length; i < opts.bigDb; i++) { const b = base[i % base.length]; exp[String(5000 + i)] = { ...b, id: b.id + '_x' + i }; } }
  const qs = { ...exp, _meta: { schema: 1 } }; const qCount = Object.keys(exp).length;
  const dom = new JSDOM('<!DOCTYPE html><html><body><div id="root"></div></body></html>', { url: 'https://example.test/love-game/', pretendToBeVisual: true, runScripts: 'outside-only' });
  const w = dom.window; const errors = [];
  try { w.localStorage.setItem('askme_lang_v1', opts.lang || 'ru'); } catch (e) {} // існуючі тести очікують російський UI; продукт за замовчуванням — українська
  if (!opts.intro) { try { w.localStorage.setItem('askme_intro_seen_v1', '1'); } catch (e) {} } // знайомство-«сторіс» показується лише новому гравцю; існуючі тести починають одразу з привітання
  w.addEventListener('error', e => errors.push('window.onerror: ' + (e.message || e.error))); w.addEventListener('unhandledrejection', e => errors.push('unhandled: ' + e.reason));
  w.console.error = (...a) => { const m = a.map(String).join(' '); if (!/act\(|Warning: /.test(m)) errors.push('console.error: ' + m.slice(0, 200)); };
  Object.defineProperty(w, 'crypto', { value: require('crypto').webcrypto }); w.TextEncoder = TextEncoder; w.TextDecoder = TextDecoder;
  // типово — телефон: заглушка потрібна завжди, бо jsdom має власний matchMedia з вікном 1024 px, тобто відповідав би «комп'ютер»
  w.matchMedia = (() => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }));
  w.fetch = async (url, init) => { url = String(url); const j = (o, ok = true) => ({ ok, status: ok ? 200 : 404, json: async () => o, text: async () => JSON.stringify(o) });
    if (url.includes('questions')) return j(qs); if (url.includes('identitytoolkit') || url.includes('securetoken')) return j({ idToken: 't', refreshToken: 'r', expiresIn: '3600', localId: 'test-user', users: [{ localId: 'test-user' }] });
    if (url.includes('workers.dev')) return j(null, false); // ШІ-проксі в тестах «недоступний» — клієнт іде запасним шляхом
    if (init && /^(PUT|PATCH|DELETE|POST)$/i.test(init.method || '')) return j(null, true); // записи в «базу» по умолчанию принимаются (как у настоящей базы при верных данных)
    return j(null, false); };
  w.eval(fs.readFileSync(path.join(root, 'node_modules/react/umd/react.development.js'), 'utf8')); w.eval(fs.readFileSync(path.join(root, 'node_modules/react-dom/umd/react-dom.development.js'), 'utf8'));
  w.eval(fs.readFileSync(path.join(root, 'node_modules/qrcode-generator/qrcode.js'), 'utf8')); // в сборке это `import qrcode from 'qrcode-generator'`
  const sleep = ms => new Promise(r => setTimeout(r, ms)); const D = w.document;
  const btns = () => [...D.querySelectorAll('button')];
  const has = t => D.body.textContent.includes(t);
  const click = async (t, wait = 400) => { const b = btns().find(x => x.textContent.replace(/\s+/g, ' ').includes(t) && !x.disabled); if (!b) return false; b.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); await sleep(wait); return true; };
  const setVal = (el, v) => { const s = Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype, 'value').set; s.call(el, v); el.dispatchEvent(new w.Event('input', { bubbles: true })); };
  const res = []; const T = (n, c) => res.push((c ? 'PASS ' : 'FAIL ') + n);
  return { fs, JSDOM, babel, html, jsx, code, exp, qs, qCount, dom, w, errors, sleep, D, btns, has, click, setVal, res, T };
};
