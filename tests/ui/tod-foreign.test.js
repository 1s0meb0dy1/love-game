// «Правда или действие»: чужу партію в каналі сесії не можна затерти. Перевіряємо три шляхи, якими це раніше ставалося:
// старт нової партії поверх чужої, ходи після того, як у каналі відкрили іншу партію, і «Продовжити гру» без зв'язку з базою.
const { boot, waitFor, sleep, txt } = require('../live-helpers.js'); const { DEFAULT_DB } = require('../tod-ui.js');
const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const btn = (E, t) => E.btns().find(b => norm(b.textContent).includes(t) && !b.disabled);
const press = async (E, t, ms = 450) => { const b = btn(E, t); if (!b) throw new Error('нет кнопки «' + t + '» | ' + txt(E).slice(0, 160)); b.dispatchEvent(new E.w.MouseEvent('click', { bubbles: true })); await sleep(ms); };
const onPlay = (E) => E.w.location.hash === '#/tod/play' && /Ход игрока:/.test(norm((E.D.querySelector('main h2') || {}).textContent));
const startTod = async (E) => { await press(E, 'Начать игру', 600); const ok = ['Нам есть 18, начать', 'Уговор принят, начать'].find(t => btn(E, t)); if (ok) await press(E, ok, 1200); };
const BUSY = 'В сессии уже идёт другая партия. Играем на этом устройстве';

(async () => {
  const S = await boot(1, { tod: DEFAULT_DB }, { players: 2 }); const { devs, db, T } = S; const [A] = devs;
  // рядок у вікні сповіщення зникає за кілька секунд, тому збираємо всі тексти, які з'являлися на екрані
  let seen = ''; const watch = setInterval(() => { try { seen += ' ' + txt(A); } catch (e) {} }, 150);
  const puts = () => db.log.filter(l => l.method === 'PUT' && /_t$/.test(l.path)).length;
  const gid = () => JSON.parse(db.todRoom().st).gid;
  try {
    await press(A, 'Начать игру', 700); await press(A, 'Правда или действие', 700); await startTod(A);
    await waitFor(() => onPlay(A), 6000);
    const key = db.todRoomKey(), mine = gid();
    T('своя партия открыта в канале', onPlay(A) && !!key && !!mine);

    // інший пристрій відкрив у каналі свою партію
    const foreign = (g) => { const n = db.todRoom(); const now = Date.now(); db.seed(key, [], { ...n, ver: n.ver + 5, by: 'dev_other', t: now, status: 'active', st: JSON.stringify({ ...JSON.parse(n.st), gid: g }), p: { dev_other: now } }); };
    foreign('foreign1');
    T('чужая партия в канале замечена: предупреждение, игра продолжается здесь', await waitFor(() => seen.includes(BUSY), 8000) && onPlay(A));
    await press(A, 'Правда', 900); await sleep(900);
    T('ход на этом устройстве не попал в чужую партию', gid() === 'foreign1' && JSON.parse(db.todRoom().st).seq === 0);

    // пауза своєї партії, потім база недоступна
    await press(A, 'Меню', 400); await press(A, 'Поставить на паузу', 900);
    seen = ''; const before = puts(); const base = A.w.fetch;
    A.w.fetch = async (u, o) => { if (/\/live\/[^/]*_t/.test(String(u))) throw new Error('offline'); return base(u, o); };
    await press(A, 'Продолжить игру', 1500); await waitFor(() => onPlay(A), 8000);
    const local = onPlay(A) && seen.includes('Другие устройства не подключатся'); A.w.fetch = base; await sleep(2500);
    T('«Продолжить игру» без связи: партия идёт на устройстве, в канал ничего не записано', local && puts() === before && gid() === 'foreign1');

    // нова партія, поки в каналі грають інші
    await press(A, 'Меню', 400); await press(A, 'Выйти', 900); await press(A, 'Сыграть ещё', 700);
    foreign('foreign2'); seen = '';
    await startTod(A); await waitFor(() => onPlay(A), 6000); await sleep(600);
    T('новая партия не затирает идущую чужую', onPlay(A) && seen.includes(BUSY) && gid() === 'foreign2' && puts() === before);
    clearInterval(watch); S.finish();
  } catch (e) { clearInterval(watch); S.crash(e); }
})();
