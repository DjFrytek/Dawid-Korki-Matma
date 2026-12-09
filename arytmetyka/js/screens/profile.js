// Odznaki, profil (awatar, motyw, ustawienia) i panel nauczyciela.
import { h, setScreen, sheet, confirmBox, toast, sfx } from '../ui.js';
import { state, save, teacher, saveTeacher, replaceState, freshState } from '../state.js';
import { ACHIEVEMENTS, levelInfo, titleFor, THEMES, AVATARS, applyTheme, starsTotal, GAMES, RANKS } from '../rewards.js';
import { register, go } from '../nav.js';
import { page } from './common.js';
import { statsView } from './stats.js';
import { pushBackup, fetchLatest } from '../sync.js';

// ---------- odznaki ----------
function achScreen() {
  const got = ACHIEVEMENTS.filter(a => state.ach[a.id]).length;
  const ranks = Object.values(GAMES).map(g => {
    const best = Math.max(0, ...['as', 'md', 'mix'].map(v => (state.games[`${g.id}:${v}`] || {}).rank || 0));
    return h('div', { class: `rank-tile ${RANKS[best].cls}` }, h('span', { class: 'rt-ic' }, best ? RANKS[best].icon : g.icon), h('b', {}, g.name), h('small', {}, best ? RANKS[best].name : 'Bez rangi'));
  });
  setScreen(page('ach',
    h('h2', { class: 'title' }, 'Odznaki'),
    h('p', { class: 'muted' }, `Zdobyte: ${got} z ${ACHIEVEMENTS.length}`),
    h('div', { class: 'bar gold' }, h('i', { style: { width: (got / ACHIEVEMENTS.length * 100) + '%' } })),
    h('h3', { class: 'section' }, 'Rangi w minigrach'),
    h('div', { class: 'rank-tiles' }, ...ranks),
    h('h3', { class: 'section' }, 'Wszystkie odznaki'),
    h('div', { class: 'ach-grid' }, ...ACHIEVEMENTS.map(a => {
      const on = !!state.ach[a.id];
      return h('button', { class: `ach ${on ? 'on' : ''}`, onClick: () => toast(h('div', {}, h('b', {}, a.name), ` · ${a.desc} · +${a.xp} XP`)) },
        h('span', { class: 'ach-ic' }, on ? a.icon : '🔒'), h('b', {}, a.name), h('small', {}, a.desc));
    }))));
}

// ---------- profil ----------
function profileScreen() {
  const li = levelInfo();
  const name = h('input', { class: 'input', value: state.profile.name, placeholder: 'Twoje imię lub ksywka', maxlength: 20, onChange: e => { state.profile.name = e.target.value.trim(); save(); } });
  const avatars = h('div', { class: 'pick-grid' }, ...AVATARS.map(([a, l]) => {
    const un = li.level >= l;
    return h('button', { class: `pick ${state.profile.avatar === a ? 'on' : ''} ${un ? '' : 'locked'}`, onClick: () => {
      if (!un) return toast(`Odblokujesz na poziomie ${l}`);
      state.profile.avatar = a; save(); sfx.tap(); profileScreen();
    } }, un ? a : h('small', {}, `🔒${l}`));
  }));
  const themes = h('div', { class: 'pick-grid themes' }, ...THEMES.map(t => {
    const un = li.level >= t.lvl;
    return h('button', { class: `pick theme ${state.profile.theme === t.id ? 'on' : ''} ${un ? '' : 'locked'}`, style: { '--tc': t.c }, onClick: () => {
      if (!un) return toast(`Motyw ${t.name}: poziom ${t.lvl}`);
      state.profile.theme = t.id; save(); applyTheme(); sfx.tap(); profileScreen();
    } }, h('i', {}), h('small', {}, un ? t.name : `🔒 ${t.lvl}`));
  }));
  const toggle = (label, key) => h('label', { class: 'toggle' }, h('span', {}, label),
    h('input', { type: 'checkbox', checked: state.settings[key], onChange: e => { state.settings[key] = e.target.checked; save(); } }), h('i', {}));

  setScreen(page('profile',
    h('section', { class: 'profile-head' },
      h('div', { class: 'big-avatar' }, state.profile.avatar),
      h('h2', {}, state.profile.name || 'Gracz'),
      h('div', { class: 'title-chip' }, `${titleFor(li.level)} · poziom ${li.level}`),
      h('div', { class: 'bar gold' }, h('i', { style: { width: li.pct * 100 + '%' } })),
      h('small', { class: 'muted' }, `${li.into} / ${li.need} XP do następnego poziomu · razem ${state.xp} XP · ${starsTotal()} ⭐`)),
    h('section', { class: 'card' }, h('h3', {}, 'Imię'), name),
    h('section', { class: 'card' }, h('h3', {}, 'Awatar'), avatars),
    h('section', { class: 'card' }, h('h3', {}, 'Motyw'), themes),
    h('section', { class: 'card' }, h('h3', {}, 'Ustawienia'), toggle('Dźwięki', 'sound'), toggle('Wibracje', 'vibrate')),
    h('button', { class: 'btn btn-ghost teacher-btn', onClick: teacherGate }, '🔑 Dla nauczyciela'),
    h('p', { class: 'muted small center' }, 'Arytmetyka · wersja 1.0'),
  ));
}

// ---------- PIN ----------
function teacherGate() {
  const t = teacher();
  const inp = h('input', { class: 'input pin', type: 'password', inputmode: 'numeric', maxlength: 8, placeholder: t.pin ? 'PIN' : 'Ustaw nowy PIN (min. 4 cyfry)' });
  let s;
  const ok = () => {
    const v = inp.value.trim();
    if (!t.pin) {
      if (!/^\d{4,8}$/.test(v)) return toast('PIN: 4–8 cyfr');
      t.pin = v; saveTeacher(t); markTeacherOk(); s.close(); go('teacher');
    } else if (v === t.pin) { markTeacherOk(); s.close(); go('teacher'); }
    else { toast('Zły PIN'); inp.value = ''; }
  };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
  s = sheet(h('div', { class: 'confirm' }, h('h3', {}, 'Panel nauczyciela'), h('p', { class: 'muted' }, t.pin ? 'Podaj PIN.' : 'Pierwsze wejście: ustaw PIN, żeby uczeń nie zmieniał ustawień.'), inp,
    h('button', { class: 'btn btn-primary big', onClick: ok }, 'Wejdź')));
  setTimeout(() => inp.focus(), 300);
}

// ---------- panel nauczyciela ----------
function teacherScreen() {
  const t = teacher();
  const field = (label, key, ph, type = 'text') => h('label', { class: 'field' }, h('small', {}, label),
    h('input', { class: 'input', type, value: t[key] || '', placeholder: ph, onChange: e => { t[key] = e.target.value.trim(); saveTeacher(t); } }));
  const status = h('p', { class: 'muted small' }, syncStatus());
  function syncStatus() {
    const tt = teacher();
    if (!tt.url) return 'Kopia w chmurze nieskonfigurowana.';
    return (tt.lastSync ? `Ostatnia kopia: ${new Date(tt.lastSync).toLocaleString('pl-PL')}` : 'Jeszcze nie wysłano kopii.') + (tt.lastError ? ` · Błąd: ${tt.lastError}` : '');
  }
  const busy = async (btn, fn) => { btn.disabled = true; const l = btn.textContent; btn.textContent = '…'; try { await fn(); } catch (e) { toast('Błąd: ' + e.message, { cls: 'bad' }); } btn.disabled = false; btn.textContent = l; status.textContent = syncStatus(); };

  const lenSel = h('select', { class: 'input', onChange: e => { state.settings.sessionLen = +e.target.value; save(); } },
    ...[20, 25, 30, 40, 50].map(n => h('option', { value: n, selected: state.settings.sessionLen === n }, `${n} zadań`)));

  setScreen(page('profile',
    h('div', { class: 'track-head' }, h('button', { class: 'back', onClick: () => go('profile') }, '‹'), h('h2', {}, 'Panel nauczyciela')),
    h('section', { class: 'card' },
      h('h3', {}, 'Kopia w Arkuszu Google'),
      h('p', { class: 'muted small' }, 'Instrukcja konfiguracji jest w pliku ', h('a', { href: 'https://github.com/DjFrytek/Dawid-Korki-Matma/blob/main/arytmetyka/backup/INSTRUKCJA.md', target: '_blank' }, 'backup/INSTRUKCJA.md'), '.'),
      field('Adres skryptu (URL wdrożenia)', 'url', 'https://script.google.com/macros/s/…/exec', 'url'),
      field('Klucz (taki jak SECRET w skrypcie)', 'key', 'np. tajne-haslo-123', 'password'),
      field('Nazwa profilu (gdy uczniów jest kilku)', 'profileId', 'uczen'),
      status,
      h('div', { class: 'stack' },
        h('button', { class: 'btn btn-primary grow', onClick: e => busy(e.currentTarget, async () => { await pushBackup(); toast('Kopia wysłana ✓'); }) }, 'Wyślij kopię teraz'),
        h('button', { class: 'btn btn-ghost grow', onClick: e => busy(e.currentTarget, async () => preview()) }, 'Podgląd ucznia z chmury'),
        h('button', { class: 'btn btn-ghost grow', onClick: e => busy(e.currentTarget, async () => restore()) }, 'Przywróć z chmury'))),
    h('section', { class: 'card' },
      h('h3', {}, 'Kopia w pliku'),
      h('div', { class: 'stack' },
        h('button', { class: 'btn btn-ghost grow', onClick: exportFile }, 'Pobierz plik'),
        h('button', { class: 'btn btn-ghost grow', onClick: importFile }, 'Wczytaj z pliku'))),
    h('section', { class: 'card' },
      h('h3', {}, 'Trening'),
      h('label', { class: 'field' }, h('small', {}, 'Długość treningu'), lenSel),
      h('label', { class: 'toggle' }, h('span', {}, 'Odblokuj wszystkie poziomy i gry'),
        h('input', { type: 'checkbox', checked: t.unlockAll, onChange: e => { const tt = teacher(); tt.unlockAll = e.target.checked; saveTeacher(tt); } }), h('i', {}))),
    h('section', { class: 'card' },
      h('h3', {}, 'Inne'),
      h('div', { class: 'stack' },
        h('button', { class: 'btn btn-ghost grow', onClick: changePin }, 'Zmień PIN'),
        h('button', { class: 'btn btn-danger grow', onClick: resetAll }, 'Wyzeruj postęp'))),
  ));
}

async function preview() {
  const data = await fetchLatest();
  if (!data.state) return toast('Brak kopii w chmurze');
  const show = () => setScreen(page('profile',
    h('div', { class: 'track-head' }, h('button', { class: 'back', onClick: () => go('teacher') }, '‹'), h('h2', {}, 'Podgląd ucznia')),
    ...statsView(data.state, { preview: true, onRefresh: async () => { const d2 = await fetchLatest().catch(e => toast('Błąd: ' + e.message)); if (d2 && d2.state) { data.state = d2.state; show(); toast('Odświeżono'); } } })));
  show();
}

async function restore() {
  const data = await fetchLatest();
  if (!data.state) return toast('Brak kopii w chmurze');
  const st = data.state;
  const ok = await confirmBox('Przywrócić kopię?', `Kopia z ${new Date(data.ts).toLocaleString('pl-PL')}: poziom ${levelInfo(st.xp).level}, ${st.totals.correct} dobrych odpowiedzi. Obecny postęp na tym urządzeniu zostanie zastąpiony.`, 'Przywróć');
  if (!ok) return;
  replaceState(st); applyTheme(); toast('Przywrócono ✓'); go('home');
}

function exportFile() {
  const blob = new Blob([JSON.stringify(state)], { type: 'application/json' });
  const a = h('a', { href: URL.createObjectURL(blob), download: `arytmetyka-${state.profile.name || 'uczen'}-${new Date().toISOString().slice(0, 10)}.json` });
  document.body.append(a); a.click(); a.remove();
}

function importFile() {
  const inp = h('input', { type: 'file', accept: '.json,application/json' });
  inp.addEventListener('change', async () => {
    const f = inp.files[0]; if (!f) return;
    try {
      const st = JSON.parse(await f.text());
      if (!st.totals || !st.facts) throw new Error('To nie jest plik kopii');
      if (await confirmBox('Wczytać kopię z pliku?', 'Obecny postęp zostanie zastąpiony.', 'Wczytaj')) { replaceState(st); applyTheme(); toast('Wczytano ✓'); go('home'); }
    } catch (e) { toast('Błąd: ' + e.message); }
  });
  inp.click();
}

function changePin() {
  const t = teacher(); t.pin = ''; saveTeacher(t); teacherGate();
}

async function resetAll() {
  if (!await confirmBox('Wyzerować cały postęp?', 'Gwiazdki, XP, statystyki i odznaki zostaną usunięte z tego urządzenia. Kopia w chmurze zostaje.', 'Dalej')) return;
  if (!await confirmBox('Na pewno?', 'Tego nie da się cofnąć (chyba że przywrócisz kopię).', 'Wyzeruj')) return;
  replaceState(freshState()); applyTheme(); toast('Wyzerowano'); go('home');
}

register('ach', achScreen);
register('profile', profileScreen);
register('teacher', () => {
  // wejście tylko po PIN-ie z profilu
  if (!sessionStorage.getItem('arytm_teacher_ok')) { go('profile', { replace: true }); return teacherGate(); }
  teacherScreen();
});

// zapamiętaj wejście z PIN-em na czas otwartej karty
function markTeacherOk() { sessionStorage.setItem('arytm_teacher_ok', '1'); }
