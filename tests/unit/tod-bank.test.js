// Режим «Правда чи дія»: гра на гроші (src/tod/bank.js) і заміна картки без штрафу (дія swap у src/tod/engine.js).
const { loadTod } = require('../tod-load.js');
const res = []; const T = (n, c) => res.push((c ? 'PASS ' : 'FAIL ') + n);
const finish = () => { console.log(res.join('\n')); console.log('--- captured runtime errors: 0'); process.exit(res.some(l => l.startsWith('FAIL')) ? 1 : 0); };
let M = null;
try { M = loadTod(['tod/model.js', 'tod/deck.js', 'tod/bank.js', 'tod/engine.js', 'tod/pause.js'], ['todBuildDeck', 'todStart', 'todApply', 'todSanitize', 'todStStr', 'todFineOf', 'todJarOf', 'todJarPay', 'todBankClean', 'todDebt', 'todBankTotal', 'todBankSettle', 'todPauseWrite', 'todPauseRead']); } catch (e) { T('модуль bank.js завантажується: ' + (e && e.message), false); finish(); }
const { todBuildDeck, todStart, todApply, todSanitize, todStStr, todFineOf, todJarOf, todJarPay, todBankClean, todBankTotal, todBankSettle } = M;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const JAR = 'https://send.monobank.ua/jar/AbC123xyz9';

T('ціна: цілі 1–1000, решта — null', todFineOf('50') === 50 && todFineOf(' 1 ') === 1 && todFineOf(1000) === 1000 && ['0', '1001', '-5', '5.5', '1e3', '', null, undefined, 'abc', '٣'].every(x => todFineOf(x) === null));
T('Банка: повне посилання, без https і з зайвими параметрами', todJarOf(JAR) === JAR && todJarOf('send.monobank.ua/jar/AbC123xyz9') === JAR && todJarOf(JAR + '?a=100&t=hi') === JAR && todJarOf('  ' + JAR + '/ ') === JAR && todJarOf('') === '');
T('Банка: чужі адреси, http, javascript: і підроблені домени відхиляються', ['http://send.monobank.ua/jar/AbC123xyz9', 'https://evil.com/jar/AbC123xyz9', 'https://send.monobank.ua.evil.com/jar/AbC123xyz9', 'https://evil.com/?u=send.monobank.ua/jar/AbC123xyz9', 'javascript:alert(1)//send.monobank.ua/jar/AbC123xyz9', 'https://send.monobank.ua@evil.com/jar/AbC123', 'https://send.monobank.ua/jar/', 'https://send.monobank.ua/jar/a<b>c1234', '4441 1111 2222 3333'].every(x => todJarOf(x) === null));
T('посилання з сумою: лише ціла додатна сума, без імен', todJarPay(JAR, 150) === JAR + '?a=150' && todJarPay(JAR, 0) === JAR && todJarPay('', 5) === '' && todJarPay('https://evil.com', 5) === '');
T('банк: неправильні ціни чи посилання -> null', todBankClean({ t: 50, d: 100, url: '' }) && ![{ t: 0, d: 1, url: '' }, { t: '50', d: 100, url: '' }, { t: 50, d: 100 }, { t: 50, d: 100, url: 'https://evil.com' }, null, [], 'x'].some(x => todBankClean(x)));

const cards = []; ['truth', 'dare'].forEach(type => ['easy', 'medium', 'hard'].forEach(d => { for (let i = 0; i < 4; i++) cards.push({ id: `td_${type[0]}${d[0]}${i}`, type, difficulty: d, text: 'x', isActive: true }); }));
const deck = todBuildDeck(cards, { hard: true, seed: 'b1' }); const ctx = { deck, level: (id) => cards.find(c => c.id === id).difficulty };
const P = ['Макс', 'Аня', 'Ігор'].map((name, i) => ({ id: 'p' + i, name, gender: i === 1 ? 'girl' : 'guy' }));
const bank = { t: 50, d: 100, url: JAR };
const start = (b = bank, n = 3) => todStart({ players: P.slice(0, n), opts: { hard: true, tone: 1, bank: b }, gid: 'g' });
const run = (st, acts) => acts.reduce((s, a) => { const r = todApply(s, { ...a, seq: s.seq }, ctx); if (!r.ok) throw new Error(a.t + ': ' + r.reason); return r.state; }, st);
const tr = (t) => [{ t: 'choose', type: 'truth' }, { t }]; const da = (diff, t) => [{ t: 'choose', type: 'dare' }, { t: 'level', diff }, { t }];

T('старт на гроші: v 2, банк у налаштуваннях; без банку — v 1 і поля bank немає', start().v === 2 && same(start().opts, { hard: true, tone: 1, bank }) && start(null).v === 1 && !('bank' in start(null).opts));
T('зіпсований банк не вмикає гру на гроші', start({ t: 5000, d: 1, url: '' }).v === 1);
let st = run(start(), [...tr('skip'), ...da('hard', 'skip'), ...tr('done'), ...da('easy', 'done'), ...da('medium', 'skip'), ...da('easy', 'done')]);
let s = todBankSettle(st);
T('борги: правда 50 + дія 100 у Макса, дія 100 в Ігоря, разом 250; забирає Аня', same(s.debts, [150, 0, 100]) && s.total === 250 && todBankTotal(st) === 250 && same(s.winners, [1]) && s.share === 250);
T('гра не на гроші: підсумку банку немає', todBankSettle(start(null)) === null && todBankTotal(start(null)) === 0);
st = run(start(bank, 2), [...tr('skip'), ...tr('done'), ...tr('skip'), ...tr('done')]); s = todBankSettle(st);
T('повна рівність: банк ділиться порівну', s.total === 100 && same(s.winners, [0, 1]) && s.share === 50);
st = run(start(bank, 2), [...tr('skip'), ...da('hard', 'done'), ...tr('skip'), ...da('easy', 'done')]);
T('однаково пропусків і виконаного: виграє той, хто виконав більше жорсткого', same(todBankSettle(st).winners, [0]));
st = run(start(bank, 2), [...tr('skip'), ...tr('done'), ...tr('skip'), ...tr('done'), ...tr('done')]);
T('однаково пропусків: виграє той, хто виконав більше', same(todBankSettle(st).winners, [0]));
st = { ...start(), stat: start().stat.map(x => ({ ...x, s: [1, 0, 0, 0] })) }; st.opts = { ...st.opts, bank: { ...bank, t: 100, d: 1 } }; st.stat[0].s = [0, 0, 1, 0]; 
T('частка на трьох не перевищує банку', (() => { const r = todBankSettle(st); return r.winners.length === 3 && r.total === 201 && r.share === 67; })());

st = run(start(), [...tr('skip')]);
T('стан проходить канал без змін', same(todSanitize(JSON.parse(todStStr(st)), deck), st));
const mut = (f) => { const x = JSON.parse(JSON.stringify(st)); f(x); return todSanitize(x, deck); };
T('канал: підмінене посилання, ціна або версія -> стан відхилено', mut(x => { x.opts.bank.url = 'https://evil.com/jar/AbC123xyz9'; }) === null && mut(x => { x.opts.bank.t = 1e6; }) === null && mut(x => { delete x.opts.bank; }) === null && mut(x => { x.v = 3; }) === null);
T('v 1 із зайвим bank: гра лишається звичайною', (() => { const x = JSON.parse(JSON.stringify(start(null))); x.opts.bank = bank; const r = todSanitize(x, deck); return r && r.v === 1 && !r.opts.bank; })());
T('пауза зберігає банк', (() => { const m = {}; const ls = { getItem: k => m[k] || null, setItem: (k, v) => { m[k] = v; } }; M.todPauseWrite(ls, { sid: 'S', t: Date.now(), deck, state: st }); const r = M.todPauseRead(ls, 'S'); return !!r && same(r.state.opts.bank, bank); })());

const dareCard = run(start(), [{ t: 'choose', type: 'dare' }, { t: 'level', diff: 'medium' }]); const sw = run(dareCard, [{ t: 'swap' }]);
T('заміна дії: інша картка того самого рівня, хід той самий, пропусків, штрафу й рядка в журналі немає', sw.phase === 'card' && sw.card.id !== dareCard.card.id && sw.card.pool === 'dare.medium' && sw.turn === 0 && sw.ev.k === 'swap' && same(sw.stat, dareCard.stat) && sw.log.length === 0 && todBankTotal(sw) === 0);
T('правду замінити не можна; поза карткою теж', !todApply(run(start(), [{ t: 'choose', type: 'truth' }]), { t: 'swap', seq: 1 }, ctx).ok && !todApply(start(), { t: 'swap', seq: 0 }, ctx).ok);
const one = todBuildDeck(cards.filter(c => !/^td_dm[123]/.test(c.id)), { hard: true, seed: 'b1' });
T('правду, якої вже немає в базі (gone), міняють без пропуску й штрафу', (() => { const a = run(start(), [{ t: 'choose', type: 'truth' }]); const b = run(a, [{ t: 'swap', gone: true }]); return b.card.id !== a.card.id && b.card.pool === 'truth' && todBankTotal(b) === 0 && same(b.stat, a.stat); })());
T('у рівні одна картка: замінити нема на що, стан не змінюється', (() => { const a = todApply(todApply(start(), { t: 'choose', type: 'dare', seq: 0 }, { ...ctx, deck: one }).state, { t: 'level', diff: 'medium', seq: 1 }, { ...ctx, deck: one }).state; const r = todApply(a, { t: 'swap', seq: 2 }, { ...ctx, deck: one }); return !r.ok && r.reason === 'empty' && r.state === a; })());
finish();
