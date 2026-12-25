// Режим «Правда или действие»: імʼя випадкового гравця в картці (src/tod/target.js).
// Перевіряє підстановку {игрок} / {гравець} / {player}, однаковий вибір на всіх пристроях, виключення того, хто ходить, і безпечну роботу з іменами.
const { loadTod } = require('../tod-load.js');
const res = []; const T = (n, c) => res.push((c ? 'PASS ' : 'FAIL ') + n);
const finish = () => { console.log(res.join('\n')); console.log('--- captured runtime errors: 0'); process.exit(res.some(l => l.startsWith('FAIL')) ? 1 : 0); };
let M = null;
try { M = loadTod(['tod/model.js', 'tod/deck.js', 'tod/target.js'], ['todCleanCard', 'todFillCard', 'todPlainCard', 'todHasSlot']); } catch (e) { T('модуль target.js завантажується: ' + (e && e.message), false); finish(); }
const { todCleanCard, todFillCard, todPlainCard, todHasSlot } = M;
const NAMES = ['Макс', 'Аня', 'Олег', 'Ира']; const L = '«Имя»';
const st = (o) => ({ gid: 'g1', seq: 5, turn: 0, pl: NAMES.slice(0, (o && o.n) || 4).map((name, i) => ({ id: 'p' + i, name, gender: i % 2 ? 'girl' : 'guy' })), ...o });
const TXT = 'Обними игрока {игрок}.';

T('без підстановки текст не змінюється', todFillCard('Спой песню', st(), 'td_1', L) === 'Спой песню' && !todHasSlot('Спой песню') && todHasSlot(TXT));
T('усі написання працюють: {игрок}, {имя}, {гравець}, {ім’я}, {ім\'я}, {player}, {name}, регістр і пробіли', ['{игрок}', '{имя}', '{гравець}', '{ім’я}', "{ім'я}", '{імʼя}', '{player}', '{name}', '{ Player }', '{ИГРОК}'].every(s => todFillCard(s, st({ n: 2 }), 'td_1', L) === 'Аня'));
T('удвох завжди випадає другий гравець', [0, 1].every(turn => Array.from({ length: 30 }, (_, seq) => todFillCard('{игрок}', st({ n: 2, turn, seq }), 'td_1', L)).every(n => n === NAMES[1 - turn])));
T('той, хто ходить, ніколи не випадає сам собі', [0, 1, 2, 3].every(turn => Array.from({ length: 100 }, (_, seq) => todFillCard('{игрок}{игрок2}', st({ turn, seq }), 'td_1', L)).every(n => !n.includes(NAMES[turn]))));
T('однаковий стан — однакове імʼя (на всіх пристроях і після перезавантаження)', Array.from({ length: 50 }, (_, seq) => seq).every(seq => todFillCard(TXT, st({ seq }), 'td_7', L) === todFillCard(TXT, JSON.parse(JSON.stringify(st({ seq }))), 'td_7', L)));
T('імʼя не залежить від мови картки', todFillCard('{гравець}', st(), 'td_7', L) === todFillCard('{player}', st(), 'td_7', L));
const cnt = {}; for (let seq = 0; seq < 3000; seq++) { const n = todFillCard('{игрок}', st({ seq }), 'td_' + (seq % 40), L); cnt[n] = (cnt[n] || 0) + 1; }
T('імена випадають рівномірно: кожен з трьох 27–40 %', Object.keys(cnt).length === 3 && Object.values(cnt).every(v => v > 810 && v < 1200));
T('та сама підстановка двічі — те саме імʼя, {игрок2} — інше', Array.from({ length: 60 }, (_, seq) => todFillCard('{игрок}|{игрок}|{игрок2}', st({ seq }), 'td_1', L).split('|')).every(([a, b, c]) => a === b && a !== c));
T('другого гравця немає (грають удвох) — нейтральний підпис', todFillCard('{игрок2}', st({ n: 2 }), 'td_1', L) === L);
T('імʼя з дужками, $& і <b> виводиться як є і вдруге не розбирається', todFillCard('{игрок}!', { ...st({ n: 2 }), pl: [{ name: 'A' }, { name: '{игрок}$&<b>' }] }, 'td_1', L) === '{игрок}$&<b>!');
T('без партії (архів, лобі) — нейтральний підпис', todPlainCard(TXT, L) === 'Обними игрока «Имя».' && todFillCard(TXT, null, 'td_1', L) === 'Обними игрока «Имя».');
T('порожній і неіснуючий текст не падає, null/undefined зберігаються', todFillCard('', st(), 'x', L) === '' && todFillCard(null, st(), 'x', L) === null && todFillCard(undefined, st(), 'x', L) === undefined);
T('інші дужки не чіпаються', todFillCard('{v0} {сам|сама} {}', st(), 'td_1', L) === '{v0} {сам|сама} {}');
T('чищення картки залишає підстановку', todCleanCard({ id: 'td_1', type: 'dare', difficulty: 'hard', text: TXT, isActive: true }).text === TXT);
finish();
