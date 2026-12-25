// Режим «Правда или действие»: імʼя випадкового гравця в тексті картки.
// У тексті пишуть {игрок} (або {гравець}, {player}, {имя}, {ім’я}, {name}); {игрок2} — ще один, інший гравець.
// Кого саме підставити, кожен пристрій рахує сам, однаково для всіх: від gid, seq та id картки. По мережі нічого додатково не передається.
import { todShuffle } from './deck.js';

const TOD_SLOT = '\\{\\s*(?:игрок|имя|гравець|ім[\'’ʼ]я|player|name)\\s*([12])?\\s*\\}';
export const TOD_SLOT_TOKEN = { ru: '{игрок}', uk: '{гравець}', en: '{player}' }; // як показуємо підстановку в підказках форм

export const todHasSlot = (text) => new RegExp(TOD_SLOT, 'i').test(String(text || ''));

// підстановка за один прохід: вставлене імʼя вдруге не розбирається; для номера, якому не вистачило гравців, — label
const todPutNames = (text, names, label) => (typeof text === 'string' ? text.replace(new RegExp(TOD_SLOT, 'gi'), (m, n) => names[(Number(n) || 1) - 1] || label) : text);

// текст поза партією (архів, адмінка, приклад у лобі): нейтральний підпис замість імені
export const todPlainCard = (text, label) => todPutNames(text, [], label);

// текст картки в партії: випадкові гравці, крім того, чий зараз хід
export const todFillCard = (text, state, cardId, label) => {
  if (!todHasSlot(text)) return text;
  const pl = state && Array.isArray(state.pl) ? state.pl : [];
  const others = todShuffle(pl.map((p, i) => i).filter(i => i !== state.turn), (state && state.gid) + ':' + (state && state.seq) + ':' + cardId);
  return todPutNames(text, others.map(i => String((pl[i] && pl[i].name) || '')), label);
};
