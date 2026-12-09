// Adaptacja: opanowanie pojedynczych działań, zapisywanie prób, dobór kolejnych zadań.
import { state, todayStr, OPS } from './state.js';
import { LEVELS, poolOf, randomFrom, TRACKS } from './levels.js';

// Progi czasu (dziesiąte części sekundy): mediana poniżej progu = "szybko".
const FAST = { add: 40, sub: 50, mul: 50, div: 60 };
const GOLD_RUN = 8; // tyle dobrych z rzędu (i szybko) daje złoto – na zawsze

export const M = { NEW: 0, LEARN: 1, GOOD: 2, MASTER: 3, GOLD: 4 };
export const M_NAME = ['Nowe', 'Ćwiczone', 'Dobrze', 'Opanowane', 'Złote'];
export const GOLD_NEED = GOLD_RUN;

function med(a) { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }

export function mastery(key, st = state) {
  const f = st.facts[key];
  if (!f || !f.h) return M.NEW;
  if (f.g) return M.GOLD; // złote już się nie cofa
  const op = key.split(':')[0];
  const h = f.h, t = f.t || [];
  if (h.length >= 3 && h.slice(-3) === '111' && med(t.slice(-3)) <= FAST[op]) return M.MASTER;
  if (h.length >= 2 && h.slice(-2) === '11') return M.GOOD;
  return M.LEARN;
}

// Ile dobrych z rzędu ma działanie (do paska postępu do złota).
export function runOf(key, st = state) {
  const f = st.facts[key];
  if (!f) return 0;
  if (f.r != null) return f.r;
  const m = (f.h || '').match(/1*$/); return m ? m[0].length : 0;
}

// Zapis jednej próby (tylko odpowiedzi wpisywane – czas jest wtedy miarodajny).
export function record(problem, ok, ms, { trackFact = true } = {}) {
  const ds = Math.min(300, Math.round(ms / 100));
  const s = state;
  s.totals.answers++;
  if (ok) { s.totals.correct++; s.totals.streak++; s.totals.bestStreak = Math.max(s.totals.bestStreak, s.totals.streak); }
  else s.totals.streak = 0;
  s.totals.fastStreak = ok && ms < 2000 ? s.totals.fastStreak + 1 : 0;

  // statystyki dnia
  const day = s.days[todayStr()] || (s.days[todayStr()] = {});
  const d = day[problem.op] || (day[problem.op] = { n: 0, ok: 0, t: [] });
  d.n++; if (ok) { d.ok++; if (d.t.length < 400) d.t.push(ds); }

  // ostatnie 20 odpowiedzi
  s.recent[problem.op] = (s.recent[problem.op] + (ok ? '1' : '0')).slice(-20);

  // pojedyncze działanie
  if (trackFact && isTracked(problem)) {
    const before = mastery(problem.key);
    const f = s.facts[problem.key] || (s.facts[problem.key] = { h: '', t: [], s: 0 });
    f.r = ok ? runOf(problem.key) + 1 : 0;
    f.h = (f.h + (ok ? '1' : '0')).slice(-GOLD_RUN);
    f.t = [...f.t, ok ? ds : 300].slice(-GOLD_RUN);
    f.s = s.totals.answers;
    if (!f.g && f.r >= GOLD_RUN && med(f.t.slice(-GOLD_RUN)) <= FAST[problem.op]) f.g = 1;
    const after = mastery(problem.key);
    return { before, after };
  }
  return null;
}

export function isTracked(p) {
  if (p.op === 'add') return p.a <= 10 && p.b <= 10;
  if (p.op === 'sub') return p.b <= 10 && p.ans >= 1 && p.ans <= 10;
  if (p.op === 'mul') return p.a <= 10 && p.b <= 10;
  return p.b <= 10 && p.ans <= 10;
}

// Waga losowania wg stanu opanowania + jak dawno było.
function weight(p) {
  const m = mastery(p.key);
  const f = state.facts[p.key];
  const ago = f ? state.totals.answers - f.s : 999;
  const stale = Math.min(3, ago / 60);
  return [5, 7, 3, 1.2 + stale, 0.5 + stale * 0.5][m];
}

function weightedPick(list, avoid) {
  const cand = list.filter(p => !avoid.includes(p.key));
  const use = cand.length ? cand : list;
  const ws = use.map(weight);
  let r = Math.random() * ws.reduce((a, b) => a + b, 0);
  for (let i = 0; i < use.length; i++) { r -= ws[i]; if (r <= 0) return use[i]; }
  return use[use.length - 1];
}

// Słabe działania z wcześniejszych poziomów (do przeplatania).
function weakFrom(levelIds) {
  const out = [];
  for (const id of levelIds) for (const p of poolOf(id) || []) {
    const m = mastery(p.key);
    if (m === M.LEARN || m === M.GOOD) out.push(p);
  }
  return out;
}

// Wszystkie ćwiczone, ale nieopanowane działania (do powtórki).
export function weakFacts() {
  const out = [];
  for (const key of Object.keys(state.facts)) {
    const m = mastery(key);
    const f = state.facts[key], op = key.split(':')[0];
    // słabe = był ostatnio błąd albo odpowiedź była wyraźnie wolna (a nie: "widziane tylko raz")
    const struggling = f.h.slice(-3).includes('0') || (f.t.length && f.t[f.t.length - 1] > FAST[op] * 1.5);
    if ((m === M.LEARN || m === M.GOOD) && struggling) {
      const [op, a, b] = key.split(':');
      out.push({ key, op, a: +a, b: +b, m });
    }
  }
  return out;
}

// Generator zadań do sesji treningowej danego poziomu.
export function makePicker(levelId) {
  const lvl = LEVELS[levelId];
  const recentKeys = [];
  let pool;
  if (levelId === 'REV') {
    const weak = weakFacts();
    const all = [];
    for (const t of Object.values(TRACKS)) for (const l of t.levels) for (const p of poolOf(l.id) || []) all.push(p);
    const byKey = new Map(all.map(p => [p.key, p]));
    pool = weak.map(w => byKey.get(w.key)).filter(Boolean);
    if (pool.length < 6) pool = all.filter(p => state.facts[p.key]); // za mało słabych – zwykła powtórka
    if (pool.length < 6) pool = poolOf('A1');
  } else pool = poolOf(levelId);
  const review = lvl.review ? weakFrom(lvl.review) : [];

  return function next() {
    let p;
    if (!pool) {
      // poziom losowy – bez powtórzeń tekstu pod rząd
      for (let i = 0; i < 10; i++) { p = randomFrom(levelId); if (!recentKeys.includes(p.key)) break; }
    } else if (review.length && Math.random() < 0.15) {
      p = weightedPick(review, recentKeys);
    } else {
      p = weightedPick(pool, recentKeys);
    }
    recentKeys.push(p.key);
    if (recentKeys.length > Math.min(4, Math.floor((pool ? pool.length : 50) / 2))) recentKeys.shift();
    return { ...p };
  };
}

// Statystyki dnia i trendy
export function dayStats(dayKey, st = state) {
  const d = st.days[dayKey];
  if (!d) return null;
  let n = 0, ok = 0; const t = [];
  const per = {};
  for (const op of OPS) {
    const x = d[op]; if (!x) continue;
    n += x.n; ok += x.ok;
    if (x.t) t.push(...x.t);
    per[op] = { n: x.n, ok: x.ok, med: x.t && x.t.length ? med(x.t) : x.med ?? null };
  }
  let medAll = t.length ? med(t) : null;
  if (medAll === null) { // starszy dzień – średnia ważona median
    let sw = 0, s = 0;
    for (const op of OPS) if (per[op] && per[op].med != null) { s += per[op].med * per[op].ok; sw += per[op].ok; }
    medAll = sw ? s / sw : null;
  }
  return { n, ok, med: medAll, per };
}

export function recentAcc(op, st = state) {
  const r = st.recent[op] || '';
  if (!r.length) return null;
  return [...r].filter(c => c === '1').length / r.length;
}
