// XP, poziom gracza, tytuły, motywy, awatary, rangi minigier, osiągnięcia.
import { state, teacher } from './state.js';
import { TRACKS, LEVELS } from './levels.js';
import { mastery, M } from './adaptive.js';

// ---------- XP i poziom gracza ----------
export function xpForLevel(n) { return 80 + 40 * (n - 1); } // XP potrzebne z poziomu n na n+1
export function levelInfo(xp = state.xp) {
  let lvl = 1, left = xp;
  while (left >= xpForLevel(lvl)) { left -= xpForLevel(lvl); lvl++; }
  return { level: lvl, into: left, need: xpForLevel(lvl), pct: left / xpForLevel(lvl) };
}

export const TITLES = [
  [1, 'Nowicjusz'], [3, 'Uczeń liczb'], [5, 'Liczykrupa'], [8, 'Rachmistrz'],
  [12, 'Mistrz rachunków'], [16, 'Czarodziej liczb'], [21, 'Arcymistrz'], [28, 'Legenda'],
];
export function titleFor(level) { let t = TITLES[0][1]; for (const [l, n] of TITLES) if (level >= l) t = n; return t; }

// c/d = kolor główny, bg = tło, sf = powierzchnie, ln = linie, pat = wzór w tle
export const THEMES = [
  { id: 'indygo', name: 'Indygo', lvl: 1, c: '#5b6cf0', d: '#4352cc', bg: '#ffffff', sf: '#f6f7fb', ln: '#e5e7ef', pat: '' },
  { id: 'ocean', name: 'Ocean', lvl: 2, c: '#1ea7e1', d: '#1384b5', bg: '#f2faff', sf: '#e4f4fd', ln: '#cfe8f6', pat: 'waves' },
  { id: 'las', name: 'Las', lvl: 4, c: '#2fae60', d: '#22884a', bg: '#f3fbf5', sf: '#e5f5ea', ln: '#cfe9d7', pat: 'dots' },
  { id: 'malina', name: 'Malina', lvl: 6, c: '#e8457a', d: '#c22d5e', bg: '#fff5f8', sf: '#fde7ee', ln: '#f6d0dc', pat: 'hearts' },
  { id: 'fiolet', name: 'Fiolet', lvl: 9, c: '#9a5cf0', d: '#7a3ed1', bg: '#f8f4ff', sf: '#efe7fd', ln: '#e0d3f7', pat: 'stars' },
  { id: 'noc', name: 'Noc', lvl: 12, c: '#7c8cff', d: '#5a69d6', dark: true, pat: 'stars' },
  { id: 'zloto', name: 'Złoto', lvl: 18, c: '#e0a100', d: '#b58200', bg: '#fffbf0', sf: '#fdf3d8', ln: '#f3e2b0', pat: 'stars' },
];
export const AVATARS = [
  ['🙂', 1], ['🐱', 1], ['🐶', 2], ['🦊', 3], ['🐼', 4], ['🐸', 5], ['🐯', 6], ['🦁', 7], ['🐙', 8],
  ['🦉', 10], ['🐺', 11], ['🦈', 13], ['🤖', 14], ['🦄', 15], ['🚀', 17], ['🐲', 19], ['👾', 22], ['👑', 25],
];

export function applyTheme() {
  const th = THEMES.find(t => t.id === state.profile.theme) || THEMES[0];
  const r = document.documentElement;
  r.style.setProperty('--primary', th.c);
  r.style.setProperty('--primary-d', th.d);
  for (const [k, v] of [['--bg', th.bg], ['--surface', th.sf], ['--line', th.ln]]) {
    if (v && !th.dark) r.style.setProperty(k, v); else r.style.removeProperty(k);
  }
  r.dataset.dark = th.dark ? '1' : '';
  r.dataset.pat = th.pat || '';
  const meta = document.querySelector('meta[name=theme-color]');
  if (meta) meta.content = th.dark ? '#161827' : (th.bg || '#ffffff');
}

// ---------- gwiazdki ----------
export function starsTotal(st = state) { return Object.values(st.levels).reduce((s, l) => s + (l.stars || 0), 0); }
export function trackStars(trackId, st = state) { return TRACKS[trackId].levels.reduce((s, l) => s + ((st.levels[l.id] || {}).stars || 0), 0); }
export function starsFor(acc, medMs, fastMs) {
  if (acc >= 0.95 && medMs <= fastMs) return 3;
  if (acc >= 0.85) return 2;
  if (acc >= 0.7) return 1;
  return 0;
}
export function isUnlocked(levelId) {
  const l = LEVELS[levelId];
  if (!l || l.special) return true;
  if (teacher().unlockAll || l.index === 0) return true;
  const prev = TRACKS[l.track].levels[l.index - 1];
  return ((state.levels[prev.id] || {}).stars || 0) >= 1;
}

// ---------- minigry ----------
export const GAMES = {
  escape: {
    id: 'escape', name: 'Ucieczka przed czasem', icon: '⏳', desc: 'Czas ucieka! Wybierz dobry wynik z 6. Trudniejsze zadania dają więcej czasu i punktów, błąd obniża trudność. Z każdą minutą dobra odpowiedź daje mniej czasu.',
    needStars: 2, ranks: [200, 500, 1000, 1800, 3000], unit: 'pkt',
  },
  sprint: {
    id: 'sprint', name: 'Sprint 60 s', icon: '⚡', desc: 'Ile zadań zdążysz rozwiązać w minutę? Wpisujesz wynik. Dobre odpowiedzi podnoszą trudność, błędy ją obniżają.',
    needStars: 5, ranks: [8, 11, 14, 17, 20], unit: 'zadań',
  },
  lives: {
    id: 'lives', name: 'Trzy życia', icon: '❤️', desc: 'Grasz, dopóki masz serca. Dobre odpowiedzi podnoszą trudność, a trudniejsze zadania dają więcej punktów.',
    needStars: 9, ranks: [150, 400, 800, 1400, 2200], unit: 'pkt',
  },
};
export const RANKS = [
  { name: 'Brak', cls: 'r0', icon: '·' },
  { name: 'Brąz', cls: 'r1', icon: '🥉' },
  { name: 'Srebro', cls: 'r2', icon: '🥈' },
  { name: 'Złoto', cls: 'r3', icon: '🥇' },
  { name: 'Diament', cls: 'r4', icon: '💎' },
  { name: 'Mistrz', cls: 'r5', icon: '👑' },
];
export function rankFor(gameId, score) {
  let r = 0; GAMES[gameId].ranks.forEach((t, i) => { if (score >= t) r = i + 1; }); return r;
}
export function gameUnlocked(gameId) { return teacher().unlockAll || starsTotal() >= GAMES[gameId].needStars; }
export function variantUnlocked(v) {
  if (teacher().unlockAll) return true;
  const st = id => (state.levels[id] || {}).stars || 0;
  if (v === 'as') return st('A1') >= 1;
  if (v === 'md') return st('B1') >= 1;
  return st('A3') >= 1 && st('B3') >= 1;
}
export function variantNeed(v) {
  return { as: 'Zdobądź gwiazdkę w „Dodawanie do 10”', md: 'Zdobądź gwiazdkę w „Mnożenie przez 1, 2, 5, 10”', mix: 'Gwiazdka w „Dodawanie do 20” i „Mnożenie przez 3 i 4”' }[v];
}

// ---------- osiągnięcia ----------
function factsMastered(pred) {
  let c = 0;
  for (const k of Object.keys(state.facts)) if (pred(k) && mastery(k) >= M.MASTER) c++;
  return c;
}
function tableMastered(n) {
  for (let i = 1; i <= 10; i++) {
    if (mastery(`mul:${n}:${i}`) < M.MASTER && mastery(`mul:${i}:${n}`) < M.MASTER) return false;
  }
  return true;
}
const maxRank = () => Math.max(0, ...Object.values(state.games).map(g => g.rank || 0));
const daysPlayed = () => Object.keys(state.days).length;
const trackDone = t => TRACKS[t].levels.every(l => ((state.levels[l.id] || {}).stars || 0) >= 1);
const allGold = () => Object.values(TRACKS).every(t => t.levels.every(l => ((state.levels[l.id] || {}).stars || 0) >= 3));

export const ACHIEVEMENTS = [
  { id: 'first', icon: '👣', name: 'Pierwszy krok', desc: 'Rozwiąż pierwsze zadanie', xp: 10, test: () => state.totals.correct >= 1 },
  { id: 'c100', icon: '💯', name: 'Setka', desc: '100 dobrych odpowiedzi', xp: 30, test: () => state.totals.correct >= 100 },
  { id: 'c500', icon: '🧮', name: 'Pracuś', desc: '500 dobrych odpowiedzi', xp: 60, test: () => state.totals.correct >= 500 },
  { id: 'c1000', icon: '🏋️', name: 'Tysiącznik', desc: '1000 dobrych odpowiedzi', xp: 100, test: () => state.totals.correct >= 1000 },
  { id: 'c3000', icon: '🏔️', name: 'Góra zadań', desc: '3000 dobrych odpowiedzi', xp: 200, test: () => state.totals.correct >= 3000 },
  { id: 's10', icon: '🔥', name: 'Rozgrzany', desc: '10 dobrych z rzędu', xp: 20, test: () => state.totals.bestStreak >= 10 },
  { id: 's25', icon: '☄️', name: 'Na fali', desc: '25 dobrych z rzędu', xp: 40, test: () => state.totals.bestStreak >= 25 },
  { id: 's50', icon: '🌋', name: 'Nie do zatrzymania', desc: '50 dobrych z rzędu', xp: 80, test: () => state.totals.bestStreak >= 50 },
  { id: 'fast10', icon: '⚡', name: 'Błyskawica', desc: '10 dobrych z rzędu, każda poniżej 2 sekund', xp: 50, test: () => state.totals.fastStreak >= 10 },
  { id: 'perfect', icon: '✨', name: 'Bez skazy', desc: 'Trening bez ani jednego błędu', xp: 30, test: () => state.totals.perfect >= 1 },
  { id: 'perfect10', icon: '🌟', name: 'Perfekcjonista', desc: '10 treningów bez błędu', xp: 80, test: () => state.totals.perfect >= 10 },
  { id: 'star3', icon: '⭐', name: 'Trzy gwiazdki', desc: 'Zdobądź 3 gwiazdki w jednym poziomie', xp: 30, test: () => Object.values(state.levels).some(l => l.stars >= 3) },
  { id: 'stars15', icon: '🌠', name: 'Zbieracz gwiazd', desc: 'Zbierz 15 gwiazdek', xp: 50, test: () => starsTotal() >= 15 },
  { id: 'stars40', icon: '🌌', name: 'Gwiezdny kolekcjoner', desc: 'Zbierz 40 gwiazdek', xp: 100, test: () => starsTotal() >= 40 },
  { id: 'trackA', icon: '➕', name: 'Ścieżka plusa', desc: 'Przejdź całą ścieżkę dodawania i odejmowania', xp: 120, test: () => trackDone('A') },
  { id: 'trackB', icon: '✖️', name: 'Ścieżka razy', desc: 'Przejdź całą ścieżkę mnożenia i dzielenia', xp: 150, test: () => trackDone('B') },
  { id: 'gold', icon: '🏆', name: 'Złoty mistrz', desc: '3 gwiazdki we wszystkich poziomach', xp: 300, test: allGold },
  { id: 't6', icon: '6️⃣', name: 'Pogromca szóstek', desc: 'Opanuj całe mnożenie przez 6', xp: 40, test: () => tableMastered(6) },
  { id: 't7', icon: '7️⃣', name: 'Pogromca siódemek', desc: 'Opanuj całe mnożenie przez 7', xp: 40, test: () => tableMastered(7) },
  { id: 't8', icon: '8️⃣', name: 'Pogromca ósemek', desc: 'Opanuj całe mnożenie przez 8', xp: 40, test: () => tableMastered(8) },
  { id: 't9', icon: '9️⃣', name: 'Pogromca dziewiątek', desc: 'Opanuj całe mnożenie przez 9', xp: 40, test: () => tableMastered(9) },
  { id: 'add50', icon: '🟢', name: 'Plusowy as', desc: 'Opanuj 50 działań dodawania', xp: 60, test: () => factsMastered(k => k.startsWith('add')) >= 50 },
  { id: 'mul50', icon: '🔷', name: 'Tabliczkowy as', desc: 'Opanuj 50 działań mnożenia', xp: 60, test: () => factsMastered(k => k.startsWith('mul')) >= 50 },
  { id: 'hint10', icon: '💡', name: 'Uczę się na błędach', desc: 'Przerób 10 podpowiedzi', xp: 30, test: () => state.totals.hints >= 10 },
  { id: 'rank3', icon: '🥇', name: 'Złota ranga', desc: 'Zdobądź rangę Złoto w minigrze', xp: 60, test: () => maxRank() >= 3 },
  { id: 'rank4', icon: '💎', name: 'Diamentowy', desc: 'Zdobądź rangę Diament w minigrze', xp: 100, test: () => maxRank() >= 4 },
  { id: 'rank5', icon: '👑', name: 'Mistrz gier', desc: 'Zdobądź rangę Mistrz w minigrze', xp: 150, test: () => maxRank() >= 5 },
  { id: 'd3', icon: '📅', name: 'Trzy dni nauki', desc: 'Ćwicz w 3 różne dni', xp: 30, test: () => daysPlayed() >= 3 },
  { id: 'd10', icon: '🗓️', name: 'Dziesięć dni nauki', desc: 'Ćwicz w 10 różnych dni', xp: 80, test: () => daysPlayed() >= 10 },
  { id: 'd30', icon: '🏅', name: 'Miesiąc nauki', desc: 'Ćwicz w 30 różnych dni', xp: 200, test: () => daysPlayed() >= 30 },
];

// Sprawdź nowe osiągnięcia, dodaj XP. Zwraca listę nowych.
export function checkAchievements() {
  const got = [];
  for (const a of ACHIEVEMENTS) {
    if (state.ach[a.id]) continue;
    try { if (a.test()) { state.ach[a.id] = Date.now(); state.xp += a.xp; got.push(a); } } catch { }
  }
  return got;
}

// Dodaj XP; zwraca informację o awansie (i nagrodach za poziom).
export function addXp(n) {
  const before = levelInfo().level;
  state.xp += Math.max(0, Math.round(n));
  const after = levelInfo().level;
  if (after > before) {
    const themes = THEMES.filter(t => t.lvl > before && t.lvl <= after);
    const avatars = AVATARS.filter(([, l]) => l > before && l <= after).map(([a]) => a);
    return { from: before, to: after, themes, avatars };
  }
  return null;
}
