// Stan aplikacji: zapis w localStorage, migracje, pomocnicze funkcje dat.

const KEY = 'arytm_state_v1';
const TEACHER_KEY = 'arytm_teacher_v1';

export const OPS = ['add', 'sub', 'mul', 'div'];
export const OP_SYMBOL = { add: '+', sub: '−', mul: '×', div: ':' };
export const OP_NAME = { add: 'Dodawanie', sub: 'Odejmowanie', mul: 'Mnożenie', div: 'Dzielenie' };

export function todayStr(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function freshState() {
  return {
    v: 1,
    profile: { name: '', avatar: '🙂', theme: 'indygo' },
    xp: 0,
    settings: { sound: true, vibrate: true, sessionLen: 30 },
    levels: {},      // id -> { stars, plays, bestAcc, bestMed }
    facts: {},       // key -> { h: '1101', t: [ds...], s: answerCounter }
    days: {},        // 'YYYY-MM-DD' -> { add: {n, ok, t:[ds]}, ... }
    recent: { add: '', sub: '', mul: '', div: '' }, // ostatnie 20 wyników '1'/'0'
    games: {},       // 'escape:as' -> { best, rank, plays }
    train: {},       // tryb Trenuj: 'add' -> { best, plays, answers }
    ach: {},         // id -> timestamp
    totals: { answers: 0, correct: 0, streak: 0, bestStreak: 0, fastStreak: 0, sessions: 0, hints: 0, perfect: 0 },
    flow: { lastTrack: 'B', sinceGame: 0 },
    created: Date.now(),
    updated: Date.now(),
  };
}

function migrate(s) {
  const f = freshState();
  // Uzupełnij brakujące pola (nowsze wersje aplikacji).
  for (const k of Object.keys(f)) if (s[k] === undefined) s[k] = f[k];
  for (const k of Object.keys(f.totals)) if (s.totals[k] === undefined) s.totals[k] = 0;
  for (const k of Object.keys(f.settings)) if (s.settings[k] === undefined) s.settings[k] = f.settings[k];
  for (const k of Object.keys(f.profile)) if (s.profile[k] === undefined) s.profile[k] = f.profile[k];
  for (const op of OPS) if (s.recent[op] === undefined) s.recent[op] = '';
  return s;
}

export let state = load();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return migrate(JSON.parse(raw));
  } catch (e) { console.warn('Nie udało się wczytać stanu', e); }
  return freshState();
}

let saveTimer = null;
const listeners = new Set();
export function onSave(fn) { listeners.add(fn); }

export function save() {
  state.updated = Date.now();
  compact();
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { console.warn(e); }
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => listeners.forEach(fn => fn()), 300);
}

export function replaceState(newState) {
  state = migrate(newState);
  save();
}

// Starsze dni: zostaw tylko podsumowanie (mediana), żeby kopia była mała.
function compact() {
  const keys = Object.keys(state.days).sort();
  const keepDetail = new Set(keys.slice(-14));
  for (const k of keys) {
    if (keepDetail.has(k)) continue;
    for (const op of OPS) {
      const d = state.days[k][op];
      if (d && d.t) { d.med = median(d.t); delete d.t; }
    }
  }
}

export function median(arr) {
  if (!arr || !arr.length) return null;
  const a = [...arr].sort((x, y) => x - y);
  const m = a.length >> 1;
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}

// Ustawienia nauczyciela trzymamy osobno (nie trafiają do kopii zapasowej).
export function teacher() {
  try { return Object.assign({ pin: '', url: '', key: '', lastSync: 0, lastError: '', unlockAll: false }, JSON.parse(localStorage.getItem(TEACHER_KEY) || '{}')); }
  catch { return { pin: '', url: '', key: '', lastSync: 0, lastError: '', unlockAll: false }; }
}
export function saveTeacher(t) { localStorage.setItem(TEACHER_KEY, JSON.stringify(t)); }
