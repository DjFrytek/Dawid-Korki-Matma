// Kopia zapasowa w Arkuszu Google (przez Google Apps Script). Konfiguracja w panelu nauczyciela.
import { state, teacher, saveTeacher, todayStr } from './state.js';
import { levelInfo, starsTotal } from './rewards.js';
import { dayStats } from './adaptive.js';

function summary() {
  const d = dayStats(todayStr());
  return {
    level: levelInfo().level, xp: state.xp, stars: starsTotal(),
    todayN: d ? d.n : 0, todayOk: d ? d.ok : 0, todayMed: d && d.med != null ? +(d.med / 10).toFixed(1) : null,
    answers: state.totals.answers, name: state.profile.name || '',
  };
}

async function call(body) {
  const t = teacher();
  if (!t.url || !t.key) throw new Error('Brak adresu lub klucza kopii');
  const res = await fetch(t.url, { method: 'POST', body: JSON.stringify({ ...body, key: t.key, profile: t.profileId || 'uczen' }) });
  const txt = await res.text();
  let data; try { data = JSON.parse(txt); } catch { throw new Error('Nieprawidłowa odpowiedź serwera'); }
  if (!data.ok) throw new Error(data.error || 'Błąd serwera');
  return data;
}

export async function pushBackup() {
  const t = teacher();
  try {
    await call({ action: 'save', summary: summary(), state });
    t.lastSync = Date.now(); t.lastError = ''; saveTeacher(t);
    return true;
  } catch (e) {
    t.lastError = e.message; saveTeacher(t);
    throw e;
  }
}

export async function fetchLatest() {
  const data = await call({ action: 'latest' });
  return data; // { ok, ts, state }
}

// Automatyczna kopia po każdej sesji (po cichu; jeśli brak internetu – spróbuje następnym razem).
export function afterSession() {
  const t = teacher();
  if (!t.url || !t.key) return;
  pushBackup().catch(() => { });
}

// Przy zamknięciu aplikacji – jeśli są niezapisane zmiany, a ostatnia kopia była dawno.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'hidden') return;
  const t = teacher();
  if (!t.url || !t.key) return;
  if (state.updated > t.lastSync && Date.now() - t.lastSync > 120000) {
    try {
      const body = JSON.stringify({ action: 'save', key: t.key, profile: t.profileId || 'uczen', summary: summary(), state });
      fetch(t.url, { method: 'POST', body, keepalive: body.length < 60000 }).then(() => { t.lastSync = Date.now(); saveTeacher(t); }).catch(() => { });
    } catch { }
  }
});
