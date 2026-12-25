// Режим «Правда чи дія»: гра «на гроші». Гравці самі домовляються про штраф за пропуск правди й дії, а гра лише рахує, хто скільки винен.
// Застосунок гроші не приймає, не зберігає і не переказує: банк — це «Банка» monobank когось із гравців (посилання перевіряється тут) або прямі перекази переможцю.
// Окремого рахунку немає: борги щоразу виводяться зі статистики пропусків (stat[i].s), тож на всіх пристроях сума однакова. Чистий модуль: без React і без app.jsx.

export const TOD_FINE_MIN = 1;
export const TOD_FINE_MAX = 1000; // грн за один пропуск, лише цілі
const TOD_JAR_RE = /^(?:https:\/\/)?send\.monobank\.ua\/jar\/([A-Za-z0-9]{6,40})\/?(?:[?#].*)?$/;

const todFineOk = (n) => Number.isInteger(n) && n >= TOD_FINE_MIN && n <= TOD_FINE_MAX;
// ціна з поля вводу -> ціле число або null
export const todFineOf = (v) => { const s = String(v === undefined || v === null ? '' : v).trim(); const n = /^\d{1,4}$/.test(s) ? Number(s) : NaN; return todFineOk(n) ? n : null; };
// посилання на Банку: '' — не вказано, null — не схоже на Банку monobank; зайві параметри відкидаються, інших адрес гра не приймає
export const todJarOf = (v) => { const s = String(v === undefined || v === null ? '' : v).trim(); if (!s) return ''; const m = s.match(TOD_JAR_RE); return m ? 'https://send.monobank.ua/jar/' + m[1] : null; };
// посилання з підставленою сумою; імен гравців і коментарів у ньому немає
export const todJarPay = (url, sum) => (todJarOf(url) ? todJarOf(url) + (Number.isInteger(sum) && sum > 0 ? '?a=' + sum : '') : '');

// { t, d, url } з лобі або каналу -> перевірений банк або null. Суворо: чужі дані не виправляються, а відхиляються
export const todBankClean = (b) => {
  if (!b || typeof b !== 'object' || Array.isArray(b) || !todFineOk(b.t) || !todFineOk(b.d) || typeof b.url !== 'string' || b.url.length > 120) return null;
  const url = todJarOf(b.url); return url === null ? null : { t: b.t, d: b.d, url };
};

const todAdd = (a) => (Array.isArray(a) ? a.reduce((n, x) => n + (Number(x) || 0), 0) : 0);
// штраф за пропуск картки з цього пулу: 'truth' або 'dare.*'
export const todFineFor = (bank, pool) => (!bank ? 0 : pool === 'truth' ? bank.t : bank.d);
// скільки гравець винен у банк: s[0] — пропущені правди, решта — дії
export const todDebt = (stat, bank) => { const s = stat && Array.isArray(stat.s) ? stat.s : []; return bank ? (Number(s[0]) || 0) * bank.t + todAdd(s.slice(1)) * bank.d : 0; };
export const todBankTotal = (st) => { const b = st && st.opts && st.opts.bank; return b ? st.stat.reduce((n, x) => n + todDebt(x, b), 0) : 0; };

// підсумок банку: null — гра не на гроші. Банк забирає той, у кого найменше пропусків; далі — більше виконаного, далі — більше жорсткого; повна рівність — порівну.
// { total, debts: [грн за гравцем], winners: [номери], share: грн на кожного (копійки відкинуто до сотих) }
export const todBankSettle = (st) => {
  const b = st && st.opts && st.opts.bank; if (!b || !Array.isArray(st.stat)) return null;
  const debts = st.stat.map(x => todDebt(x, b)); const total = todAdd(debts);
  const key = st.stat.map(x => [-todAdd(x.s), todAdd(x.d), Number(x.dh) || 0]);
  const cmp = (a, c) => a[0] - c[0] || a[1] - c[1] || a[2] - c[2];
  const best = key.reduce((m, k) => (cmp(k, m) > 0 ? k : m), key[0]);
  const winners = key.map((k, i) => (cmp(k, best) === 0 ? i : -1)).filter(i => i >= 0);
  return { total, debts, winners, share: Math.floor((total * 100) / winners.length) / 100 };
};
