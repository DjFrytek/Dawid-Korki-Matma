// Definicje poziomów (ścieżek) i generatory działań.
import { OP_SYMBOL } from './state.js';

export function mk(op, a, b) {
  let ans;
  if (op === 'add') ans = a + b;
  else if (op === 'sub') ans = a - b;
  else if (op === 'mul') ans = a * b;
  else ans = a / b;
  return { op, a, b, ans, key: `${op}:${a}:${b}`, text: `${a} ${OP_SYMBOL[op]} ${b}` };
}

const rnd = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
const range = (lo, hi) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);

// ---------- pule pojedynczych działań (śledzone osobno) ----------
function addPool(filter) {
  const out = [];
  for (const a of range(1, 10)) for (const b of range(1, 10)) if (filter(a, b)) out.push(mk('add', a, b));
  return out;
}
function subPool(filter) { // c - b = r, gdzie c = r + b
  const out = [];
  for (const r of range(1, 10)) for (const b of range(1, 10)) if (filter(r + b, b, r)) out.push(mk('sub', r + b, b));
  return out;
}
function mulPool(factors) {
  const out = [];
  for (const a of range(1, 10)) for (const b of range(1, 10))
    if (factors.includes(a) || factors.includes(b)) out.push(mk('mul', a, b));
  return out;
}
function divPool(divisors) { // (q*b) : b = q
  const out = [];
  for (const q of range(1, 10)) for (const b of divisors) out.push(mk('div', q * b, b));
  return out;
}

// ---------- generatory losowe (większe liczby) ----------
function genAddSub1() { // dwucyfrowa ± jednocyfrowa
  if (Math.random() < 0.5) {
    const b = rnd(2, 9); const a = rnd(11, 99 - b); return mk('add', a, b);
  }
  const b = rnd(2, 9); const a = rnd(Math.max(11, b + 10), 99); return mk('sub', a, b);
}
function genAddSub2() { // dwucyfrowa ± dwucyfrowa, wynik do 100
  if (Math.random() < 0.5) {
    const a = rnd(11, 88); const b = rnd(11, Math.min(89, 100 - a)); return mk('add', a, b);
  }
  const a = rnd(25, 99); const b = rnd(11, a - 5); return mk('sub', a, b);
}
function genAddSub3() { // wyniki w setkach
  if (Math.random() < 0.55) {
    const a = rnd(35, 199); const b = rnd(Math.max(11, 101 - a), 99); return mk('add', a, b);
  }
  const a = rnd(101, 250); const b = rnd(12, 99); return mk('sub', a, b);
}
function genMul2() { // mała dwucyfrowa × jednocyfrowa
  const a = rnd(11, 25); const b = rnd(2, 5);
  return Math.random() < 0.5 ? mk('mul', a, b) : mk('mul', b, a);
}
function genDiv2() { // dzielenie z wynikiem dwucyfrowym
  const b = rnd(2, 9); const q = rnd(11, b <= 4 ? 30 : 15);
  return mk('div', q * b, b);
}
function genMul3() { // dwucyfrowa × jednocyfrowa, wyniki w setkach
  const a = rnd(12, 99); const b = rnd(2, 9);
  return Math.random() < 0.5 ? mk('mul', a, b) : mk('mul', b, a);
}

// ---------- poziomy ----------
// fast = próg mediany czasu (ms) na 3 gwiazdki; mix = mieszanie z poprzednimi poziomami
export const TRACKS = {
  A: {
    id: 'A', name: 'Dodawanie i odejmowanie', icon: '+−', color: 'var(--track-a)',
    levels: [
      { id: 'A1', name: 'Dodawanie do 10', ex: '4 + 5', pool: () => addPool((a, b) => a + b <= 10), fast: 3000 },
      { id: 'A2', name: 'Odejmowanie do 10', ex: '9 − 4', pool: () => subPool(c => c <= 10), fast: 3000 },
      { id: 'A3', name: 'Dodawanie przez 10', ex: '8 + 6', pool: () => addPool((a, b) => a + b > 10 && a < 10 && b < 10), fast: 3500, review: ['A1'] },
      { id: 'A4', name: 'Odejmowanie przez 10', ex: '14 − 6', pool: () => subPool((c, b, r) => c > 10 && b < 10 && r < 10), fast: 3500, review: ['A2', 'A3'] },
      { id: 'A5', name: 'Dwucyfrowe ± jednocyfrowe', ex: '47 + 8', gen: genAddSub1, fast: 6000, op: ['add', 'sub'] },
      { id: 'A6', name: 'Dwucyfrowe ± dwucyfrowe', ex: '47 + 38', gen: genAddSub2, fast: 9000, op: ['add', 'sub'] },
      { id: 'A7', name: 'Wyniki w setkach', ex: '86 + 57', gen: genAddSub3, fast: 12000, op: ['add', 'sub'] },
    ],
  },
  B: {
    id: 'B', name: 'Mnożenie i dzielenie', icon: '×:', color: 'var(--track-b)',
    levels: [
      { id: 'B1', name: 'Mnożenie przez 1, 2, 5, 10', ex: '5 × 7', pool: () => mulPool([1, 2, 5, 10]), fast: 3500 },
      { id: 'B2', name: 'Dzielenie przez 1, 2, 5, 10', ex: '35 : 5', pool: () => divPool([1, 2, 5, 10]), fast: 4000, review: ['B1'] },
      { id: 'B3', name: 'Mnożenie przez 3 i 4', ex: '4 × 6', pool: () => mulPool([3, 4]), fast: 3500, review: ['B1'] },
      { id: 'B4', name: 'Dzielenie przez 3 i 4', ex: '24 : 4', pool: () => divPool([3, 4]), fast: 4000, review: ['B2', 'B3'] },
      { id: 'B5', name: 'Mnożenie przez 6 i 7', ex: '7 × 6', pool: () => mulPool([6, 7]), fast: 4000, review: ['B1', 'B3'] },
      { id: 'B6', name: 'Dzielenie przez 6 i 7', ex: '42 : 7', pool: () => divPool([6, 7]), fast: 4500, review: ['B4', 'B5'] },
      { id: 'B7', name: 'Mnożenie przez 8 i 9', ex: '8 × 9', pool: () => mulPool([8, 9]), fast: 4000, review: ['B5'] },
      { id: 'B8', name: 'Dzielenie przez 8 i 9', ex: '72 : 8', pool: () => divPool([8, 9]), fast: 4500, review: ['B6', 'B7'] },
      { id: 'B9', name: 'Cała tabliczka', ex: '6 × 8, 63 : 9', pool: () => [...mulPool(range(1, 10)), ...divPool(range(1, 10))], fast: 3500 },
      { id: 'B10', name: 'Mnożenie dwucyfrowej', ex: '14 × 3', gen: genMul2, fast: 8000, op: ['mul'] },
      { id: 'B11', name: 'Dzielenie z większym wynikiem', ex: '84 : 4', gen: genDiv2, fast: 9000, op: ['div'] },
      { id: 'B12', name: 'Mnożenie w setkach', ex: '47 × 6', gen: genMul3, fast: 12000, op: ['mul'] },
    ],
  },
};

export const LEVELS = {};
for (const t of Object.values(TRACKS)) t.levels.forEach((l, i) => { l.track = t.id; l.index = i; LEVELS[l.id] = l; });

// Specjalny poziom: powtórka najsłabszych działań (budowany dynamicznie).
LEVELS.REV = { id: 'REV', name: 'Powtórka słabych działań', ex: '', track: null, fast: 4000, special: true };

const poolCache = {};
export function poolOf(levelId) {
  const l = LEVELS[levelId];
  if (!l || !l.pool) return null;
  return poolCache[levelId] || (poolCache[levelId] = l.pool());
}

export function randomFrom(levelId) {
  const l = LEVELS[levelId];
  if (l.gen) return l.gen();
  const p = poolOf(levelId);
  return p[Math.floor(Math.random() * p.length)];
}

// Wszystkie śledzone działania danego typu (do map opanowania).
export function allFactsOfOp(op) {
  if (op === 'add') return addPool(() => true);
  if (op === 'sub') return subPool(() => true);
  if (op === 'mul') return mulPool(range(1, 10));
  return divPool(range(1, 10));
}

// Poziomy trudności w minigrach.
export const GAME_TIERS = {
  as: [['A1', 'A2'], ['A3', 'A4'], ['A5'], ['A6'], ['A7']],
  md: [['B1', 'B2'], ['B3', 'B4'], ['B5', 'B6', 'B7', 'B8'], ['B10', 'B11'], ['B12']],
  mix: [['A1', 'A2', 'B1', 'B2'], ['A3', 'A4', 'B3', 'B4'], ['A5', 'B5', 'B6', 'B7', 'B8'], ['A6', 'B10', 'B11'], ['A7', 'B12']],
};
export const VARIANT_NAME = { as: 'Dodawanie i odejmowanie', md: 'Mnożenie i dzielenie', mix: 'Wszystko' };
