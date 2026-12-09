/**
 * Arytmetyka – kopia zapasowa postępów w Arkuszu Google.
 * Wklej ten kod w Rozszerzenia → Apps Script (instrukcja: INSTRUKCJA.md).
 *
 * WAŻNE: zmień SECRET na własne hasło i wpisz to samo hasło w aplikacji
 * (Profil → Dla nauczyciela → Klucz).
 */
const SECRET = 'ZMIEN-MNIE';
const KEEP_ROWS = 300;   // ile ostatnich kopii trzymać (starsze są usuwane)
const CHUNK = 45000;     // komórka arkusza mieści max 50 000 znaków
const DATA_COL = 11;     // od tej kolumny zapisywane są dane (JSON)

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.tryLock(10000);
  try {
    const body = JSON.parse(e.postData.contents);
    if (SECRET === 'ZMIEN-MNIE') return out({ ok: false, error: 'Ustaw SECRET w skrypcie' });
    if (body.key !== SECRET) return out({ ok: false, error: 'Zły klucz' });
    const profile = String(body.profile || 'uczen').slice(0, 40);
    if (body.action === 'save') return out(save(profile, body));
    if (body.action === 'latest') return out(latest(profile));
    return out({ ok: false, error: 'Nieznana akcja' });
  } catch (err) {
    return out({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

// Wejście na adres w przeglądarce – tylko sprawdzenie, że skrypt działa.
function doGet() {
  return out({ ok: true, info: 'Kopia Arytmetyki działa.' });
}

function getSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('Kopie');
  if (!sh) {
    sh = ss.insertSheet('Kopie');
    const head = ['Data', 'Profil', 'Imię', 'Poziom', 'XP', 'Gwiazdki', 'Zadań dziś', 'Dobrych dziś', 'Typowy czas dziś (s)', 'Wszystkich odpowiedzi', 'Dane (JSON) →'];
    sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function save(profile, body) {
  const sh = getSheet();
  const s = body.summary || {};
  const json = JSON.stringify(body.state);
  const chunks = [];
  for (let i = 0; i < json.length; i += CHUNK) chunks.push(json.slice(i, i + CHUNK));
  const row = sh.getLastRow() + 1;
  sh.getRange(row, 1, 1, 10).setValues([[new Date(), profile, s.name || '', s.level, s.xp, s.stars, s.todayN, s.todayOk, s.todayMed, s.answers]]);
  sh.getRange(row, DATA_COL, 1, chunks.length).setNumberFormat('@').setValues([chunks]);
  const extra = sh.getLastRow() - 1 - KEEP_ROWS;
  if (extra > 0) sh.deleteRows(2, extra);
  return { ok: true };
}

function latest(profile) {
  const sh = getSheet();
  const last = sh.getLastRow();
  if (last < 2) return { ok: true, state: null };
  const profiles = sh.getRange(2, 2, last - 1, 1).getValues();
  for (let i = profiles.length - 1; i >= 0; i--) {
    if (String(profiles[i][0]) !== profile) continue;
    const r = i + 2;
    const width = sh.getLastColumn();
    const date = sh.getRange(r, 1).getValue();
    const data = sh.getRange(r, DATA_COL, 1, width - DATA_COL + 1).getValues()[0].filter(String).join('');
    return { ok: true, ts: new Date(date).getTime(), state: JSON.parse(data) };
  }
  return { ok: true, state: null };
}

function out(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
