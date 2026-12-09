// Drabina trudności (drobne stopnie dla każdego działania) i silnik "pułapu",
// który rośnie przy dobrych odpowiedziach i spada przy błędach.
import { mk } from './levels.js';

const rnd = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const carryAdd = (a, b) => (a % 10) + (b % 10) >= 10;
const borrowSub = (a, b) => (a % 10) < (b % 10);

// Losuj, dopóki warunek nie jest spełniony.
function until(gen, cond, tries = 200) {
  let p;
  for (let i = 0; i < tries; i++) { p = gen(); if (cond(p)) return p; }
  return p;
}
const swap = (op, a, b) => (Math.random() < 0.5 ? mk(op, a, b) : mk(op, b, a));

export const LADDERS = {
  add: [
    { name: 'wynik do 5', gen: () => until(() => mk('add', rnd(1, 4), rnd(1, 4)), p => p.ans <= 5) },
    { name: 'wynik do 10', gen: () => until(() => mk('add', rnd(1, 9), rnd(1, 9)), p => p.ans <= 10 && p.ans > 4) },
    { name: 'przez 10, małe', gen: () => until(() => swap('add', rnd(6, 9), rnd(2, 5)), p => p.ans > 10) },
    { name: 'do 20', gen: () => (Math.random() < 0.2 ? swap('add', 10, rnd(1, 10)) : until(() => mk('add', rnd(3, 9), rnd(3, 9)), p => p.ans > 10)) },
    { name: '2-cyfrowa + 1-cyfrowa', gen: () => until(() => mk('add', rnd(11, 89), rnd(2, 9)), p => !carryAdd(p.a, p.b)) },
    { name: '2-cyfrowa + 1-cyfrowa z przeniesieniem', gen: () => until(() => mk('add', rnd(11, 89), rnd(2, 9)), p => carryAdd(p.a, p.b)) },
    { name: '2-cyfrowe bez przeniesienia', gen: () => until(() => mk('add', rnd(11, 78), rnd(11, 78)), p => !carryAdd(p.a, p.b) && p.ans < 100) },
    { name: '2-cyfrowe z przeniesieniem', gen: () => until(() => mk('add', rnd(11, 78), rnd(11, 78)), p => carryAdd(p.a, p.b) && p.ans <= 100) },
    { name: 'wyniki ponad 100', gen: () => until(() => mk('add', rnd(25, 99), rnd(25, 99)), p => p.ans > 100) },
    { name: '3-cyfrowa + 2-cyfrowa', gen: () => mk('add', rnd(101, 899), rnd(12, 99)) },
  ],
  sub: [
    { name: 'do 5', gen: () => { const c = rnd(2, 5); return mk('sub', c, rnd(1, c - 1)); } },
    { name: 'do 10', gen: () => { const c = rnd(5, 10); return mk('sub', c, rnd(1, c - 1)); } },
    { name: 'przez 10, małe', gen: () => until(() => mk('sub', rnd(11, 14), rnd(2, 6)), p => p.ans < 10) },
    { name: 'do 20', gen: () => {
      const r = Math.random();
      if (r < 0.1) { const c = rnd(11, 20); return mk('sub', c, 10); }        // np. 17 − 10
      if (r < 0.2) { const c = rnd(11, 19); return mk('sub', c, c - 10); }    // np. 17 − 7
      return until(() => mk('sub', rnd(11, 18), rnd(3, 9)), p => p.ans < 10);
    } },
    { name: '2-cyfrowa − 1-cyfrowa', gen: () => until(() => mk('sub', rnd(21, 99), rnd(2, 9)), p => !borrowSub(p.a, p.b)) },
    { name: '2-cyfrowa − 1-cyfrowa z pożyczką', gen: () => until(() => mk('sub', rnd(21, 99), rnd(2, 9)), p => borrowSub(p.a, p.b)) },
    { name: '2-cyfrowe bez pożyczki', gen: () => until(() => { const a = rnd(25, 99); return mk('sub', a, rnd(11, a - 10)); }, p => !borrowSub(p.a, p.b)) },
    { name: '2-cyfrowe z pożyczką', gen: () => until(() => { const a = rnd(25, 99); return mk('sub', a, rnd(11, a - 5)); }, p => borrowSub(p.a, p.b)) },
    { name: 'od liczby ponad 100', gen: () => until(() => mk('sub', rnd(101, 199), rnd(12, 99)), p => p.ans > 0) },
    { name: '3-cyfrowa − 2-cyfrowa', gen: () => mk('sub', rnd(200, 999), rnd(12, 99)) },
  ],
  mul: [
    { name: '× 1, 2, 10', gen: () => swap('mul', pick([1, 2, 10]), rnd(1, 10)) },
    { name: '× 5', gen: () => swap('mul', 5, rnd(1, 10)) },
    { name: '× 3, 4', gen: () => swap('mul', pick([3, 4]), rnd(2, 10)) },
    { name: '× 6, 7', gen: () => swap('mul', pick([6, 7]), rnd(2, 10)) },
    { name: '× 8, 9', gen: () => swap('mul', pick([8, 9]), rnd(2, 10)) },
    { name: 'cała tabliczka', gen: () => mk('mul', rnd(3, 9), rnd(3, 9)) },
    { name: 'mała 2-cyfrowa × 1-cyfrowa', gen: () => swap('mul', rnd(11, 19), rnd(2, 5)) },
    { name: '2-cyfrowa × 1-cyfrowa', gen: () => swap('mul', rnd(12, 49), rnd(2, 9)) },
    { name: 'większa 2-cyfrowa × 1-cyfrowa', gen: () => swap('mul', rnd(51, 99), rnd(3, 9)) },
    { name: '3-cyfrowa × 1-cyfrowa', gen: () => mk('mul', rnd(101, 250), rnd(2, 6)) },
  ],
  div: [
    { name: ': 1, 2, 10', gen: () => { const b = pick([1, 2, 10]); return mk('div', b * rnd(1, 10), b); } },
    { name: ': 5', gen: () => mk('div', 5 * rnd(1, 10), 5) },
    { name: ': 3, 4', gen: () => { const b = pick([3, 4]); return mk('div', b * rnd(2, 10), b); } },
    { name: ': 6, 7', gen: () => { const b = pick([6, 7]); return mk('div', b * rnd(2, 10), b); } },
    { name: ': 8, 9', gen: () => { const b = pick([8, 9]); return mk('div', b * rnd(2, 10), b); } },
    { name: 'cała tabliczka', gen: () => { const b = rnd(3, 9); return mk('div', b * rnd(3, 9), b); } },
    { name: 'wynik do 20', gen: () => { const b = rnd(2, 5); return mk('div', b * rnd(11, 20), b); } },
    { name: 'wynik do 30', gen: () => { const b = rnd(2, 9); return mk('div', b * rnd(11, b <= 4 ? 30 : 15), b); } },
    { name: 'większe liczby', gen: () => { const b = rnd(3, 9); return mk('div', b * rnd(15, 60), b); } },
    { name: 'wynik ponad 100', gen: () => { const b = rnd(2, 5); return mk('div', b * rnd(101, 199), b); } },
  ],
};

export const MAX_STAGE = 10;

// Typowy czas na rozwiązanie zadania z danego stopnia (ms) – do oceny "szybko" i bonusu czasu.
const EXPECT = [3000, 3200, 4000, 4500, 5500, 6500, 8000, 9500, 11000, 13000];
export function expectedMs(stage, op) {
  const base = EXPECT[stage - 1];
  return op === 'mul' || op === 'div' ? base * 1.1 : base;
}

// Tryby: zestaw działań dla każdego wariantu.
export const MODE_OPS = {
  add: ['add'], sub: ['sub'], mul: ['mul'], div: ['div'],
  as: ['add', 'sub'], md: ['mul', 'div'], mix: ['add', 'sub', 'mul', 'div'],
};
export const MODE_NAME = {
  add: 'Dodawanie', sub: 'Odejmowanie', mul: 'Mnożenie', div: 'Dzielenie',
  as: 'Dodawanie i odejmowanie', md: 'Mnożenie i dzielenie', mix: 'Wszystko',
};
export const MODE_ICON = { add: '+', sub: '−', mul: '×', div: ':', as: '+−', md: '×:', mix: '∗' };

// Silnik pułapu trudności.
// near = jaka część zadań jest blisko pułapu (reszta to łatwiejsze, dla utrwalenia).
export function makeEngine(mode, { near = 0.6, warmup = 8, start = 1 } = {}) {
  const ops = MODE_OPS[mode];
  const e = {
    cap: start, peak: start, answers: 0, recent: [],
    stageOf(c = e.cap) { return Math.min(MAX_STAGE, Math.max(1, Math.floor(c))); },
    next() {
      const top = e.stageOf();
      let stage;
      if (Math.random() < near) {
        const frac = e.cap - Math.floor(e.cap);
        stage = Math.min(MAX_STAGE, top + (Math.random() < frac ? 1 : 0));
      } else stage = 1 + Math.floor(Math.random() * top);
      let p;
      for (let i = 0; i < 12; i++) {
        p = LADDERS[pick(ops)][stage - 1].gen();
        if (!e.recent.includes(p.key)) break;
      }
      e.recent.push(p.key); if (e.recent.length > 6) e.recent.shift();
      return { ...p, stage };
    },
    // zwraca zmianę pułapu
    answer(p, ok, ms) {
      e.answers++;
      const before = e.cap;
      const top = e.stageOf();
      if (ok) {
        const fast = ms <= expectedMs(p.stage, p.op);
        // pułap rośnie tylko od zadań z bieżącego pułapu (łatwe przerywniki nic nie dają)
        let up = p.stage >= top ? (fast ? 0.35 : 0.15) : 0;
        if (e.answers <= warmup) up *= 2;             // rozgrzewka: szybciej w górę
        e.cap = Math.min(MAX_STAGE + 0.99, e.cap + up);
      } else {
        e.cap = Math.max(1, e.cap - (p.stage >= top ? 0.7 : 1));
      }
      e.peak = Math.max(e.peak, e.cap);
      return e.cap - before;
    },
  };
  return e;
}

export const fmtStage = c => c.toFixed(1).replace('.', ',');
