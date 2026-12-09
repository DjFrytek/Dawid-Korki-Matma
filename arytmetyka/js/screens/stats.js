// Postępy: dzień dzisiejszy (mediana), ostatnie 20 odpowiedzi, mapy opanowania, wykres dni, rekordy.
import { h, setScreen, toast, fmtSec, pct } from '../ui.js';
import { state as liveState, todayStr, OPS, OP_SYMBOL, OP_NAME } from '../state.js';
import { mastery, M_NAME, M, dayStats, recentAcc, runOf, GOLD_NEED } from '../adaptive.js';
import { GAMES, RANKS, levelInfo, starsTotal, titleFor } from '../rewards.js';
import { VARIANT_NAME, mk } from '../levels.js';
import { MODE_NAME, MODE_ICON, fmtStage } from '../ladder.js';
import { register, go } from '../nav.js';
import { page } from './common.js';

let mapOp = 'mul';

export function statsView(st, { preview = false, onRefresh } = {}) {
  const today = todayStr();
  const d = dayStats(today, st);
  const days = Object.keys(st.days).filter(k => k < today).sort();
  const prev = days.length ? dayStats(days[days.length - 1], st) : null;

  // ---- dziś ----
  let cmp = null;
  if (d && prev && d.med != null && prev.med != null && d.med < prev.med - 0.5)
    cmp = h('div', { class: 'praise' }, `🚀 Dziś szybciej niż poprzednio o ${fmtSec(prev.med - d.med)}`);
  const todayBox = h('section', { class: 'card' },
    h('h3', {}, 'Dziś'),
    d ? h('div', { class: 'tiles' },
      h('div', { class: 'tile' }, h('small', {}, 'Zadania'), h('b', {}, d.n)),
      h('div', { class: 'tile' }, h('small', {}, 'Dobre'), h('b', {}, d.ok)),
      h('div', { class: 'tile' }, h('small', {}, 'Typowy czas'), h('b', {}, fmtSec(d.med)))) :
      h('p', { class: 'muted' }, 'Dziś jeszcze nic. Zagraj, a tu pojawią się wyniki!'),
    cmp,
    h('p', { class: 'muted small' }, 'Typowy czas to mediana: kilka wolnych odpowiedzi go nie psuje.'));

  // ---- ostatnie 20 per działanie ----
  const opsBox = h('section', { class: 'card' }, h('h3', {}, 'Ostatnie 20 odpowiedzi'),
    ...OPS.map(op => {
      const a = recentAcc(op, st);
      const per = d && d.per[op];
      return h('div', { class: 'op-row' },
        h('span', { class: `op-ic op-${op}` }, OP_SYMBOL[op]),
        h('div', { class: 'grow' }, h('div', { class: 'op-name' }, h('b', {}, OP_NAME[op]), h('small', { class: 'muted' }, per && per.med != null ? `dziś ${fmtSec(per.med)}` : '')),
          h('div', { class: 'bar ok' }, h('i', { style: { width: ((a || 0) * 100) + '%' } }))),
        h('b', { class: 'op-pct' }, a == null ? '–' : pct(a)));
    }));

  // ---- mapa opanowania ----
  const mapBox = h('section', { class: 'card' });
  const drawMap = () => {
    mapBox.innerHTML = '';
    const counts = [0, 0, 0, 0, 0];
    const grid = h('div', { class: 'mgrid' });
    const rowLabel = { add: '+', sub: '−', mul: '×', div: ':' }[mapOp];
    grid.append(h('i', { class: 'hd corner' }, rowLabel));
    for (let c = 1; c <= 10; c++) grid.append(h('i', { class: 'hd' }, c));
    for (let r = 1; r <= 10; r++) {
      grid.append(h('i', { class: 'hd' }, r));
      for (let c = 1; c <= 10; c++) {
        let p;
        if (mapOp === 'add') p = mk('add', r, c);
        else if (mapOp === 'mul') p = mk('mul', r, c);
        else if (mapOp === 'sub') p = mk('sub', c + r, r);   // wiersz: ile odejmujesz, kolumna: wynik
        else p = mk('div', c * r, r);                        // wiersz: przez ile dzielisz, kolumna: wynik
        const m = mastery(p.key, st); counts[m]++;
        const f = st.facts[p.key];
        grid.append(h('button', {
          class: `cell m${m}`, onClick: () => toast(h('div', {}, h('b', {}, `${p.text} = ${p.ans}`), ` · ${M_NAME[m]}`, f && f.t && f.t.length ? ` · ostatnio ${fmtSec(f.t[f.t.length - 1])}` : '', m > M.NEW && m < M.GOLD ? ` · do złota: ${Math.min(runOf(p.key, st), GOLD_NEED)}/${GOLD_NEED} z rzędu` : '')),
        }));
      }
    }
    const axis = { add: 'Wiersz + kolumna', mul: 'Wiersz × kolumna', sub: 'Wiersz: ile odejmujesz · kolumna: wynik', div: 'Wiersz: przez ile dzielisz · kolumna: wynik' }[mapOp];
    mapBox.append(
      h('h3', {}, 'Mapa opanowania'),
      h('div', { class: 'seg' }, ...OPS.map(op => h('button', { class: mapOp === op ? 'on' : '', onClick: () => { mapOp = op; drawMap(); } }, OP_SYMBOL[op]))),
      grid,
      h('small', { class: 'muted center block' }, axis),
      h('small', { class: 'muted center block' }, `Opanowane: 3 dobre z rzędu i szybko. Złote: ${GOLD_NEED} dobrych z rzędu – zostaje na zawsze.`),
      h('div', { class: 'legend' }, ...[4, 3, 2, 1, 0].map(m => h('span', {}, h('i', { class: `cell m${m}` }), `${M_NAME[m]} ${counts[m]}`))));
  };
  drawMap();

  // ---- wykres 14 dni ----
  const chartBox = h('section', { class: 'card' }, h('h3', {}, 'Ostatnie 14 dni'), chart(st));

  // ---- minigry ----
  const gamesBox = h('section', { class: 'card' }, h('h3', {}, 'Rekordy w minigrach'),
    ...Object.values(GAMES).map(g => h('div', { class: 'grec' }, h('b', {}, `${g.icon} ${g.name}`),
      h('div', { class: 'grec-row' }, ...['as', 'md', 'mix'].map(v => {
        const s = st.games[`${g.id}:${v}`];
        return h('div', { class: 'grec-cell' }, h('small', { class: 'muted' }, VARIANT_NAME[v]),
          h('b', {}, s ? `${s.best}` : '–'), s && s.rank ? h('span', { class: `rank-chip ${RANKS[s.rank].cls}` }, `${RANKS[s.rank].icon} ${RANKS[s.rank].name}`) : null);
      })))));

  const trainBox = h('section', { class: 'card' }, h('h3', {}, 'Trenuj: rekordy trudności'),
    h('div', { class: 'grec-row four' }, ...['add', 'sub', 'mul', 'div', 'as', 'md', 'mix'].map(m => {
      const r = (st.train || {})[m];
      return h('div', { class: 'grec-cell' }, h('small', { class: 'muted' }, `${MODE_ICON[m]} ${MODE_NAME[m]}`), h('b', {}, r ? fmtStage(r.best) : '–'), r ? h('small', { class: 'muted' }, `${r.answers} zadań`) : null);
    })));

  const li = levelInfo(st.xp);
  const header = preview ? h('section', { class: 'card preview-head' },
    h('h3', {}, `Podgląd: ${st.profile.name || 'uczeń'} ${st.profile.avatar}`),
    h('p', {}, `Poziom ${li.level} (${titleFor(li.level)}) · ${starsTotal(st)} ⭐ · ${st.totals.correct} dobrych odpowiedzi · ${Object.keys(st.days).length} ${Object.keys(st.days).length === 1 ? 'dzień' : 'dni'} nauki`),
    h('p', { class: 'muted small' }, `Ostatnia zmiana: ${new Date(st.updated).toLocaleString('pl-PL')}`),
    onRefresh ? h('button', { class: 'btn btn-ghost', onClick: onRefresh }, 'Odśwież') : null) : null;

  return [header, todayBox, opsBox, mapBox, chartBox, trainBox, gamesBox];
}

function chart(st) {
  const days = [];
  for (let i = 13; i >= 0; i--) { const dt = new Date(); dt.setDate(dt.getDate() - i); days.push(todayStr(dt)); }
  const data = days.map(k => ({ k, s: dayStats(k, st) }));
  const maxN = Math.max(10, ...data.map(x => x.s ? x.s.n : 0));
  const meds = data.filter(x => x.s && x.s.med != null).map(x => x.s.med);
  const maxMed = Math.max(30, ...meds);
  const W = 320, H = 150, bw = W / 14;
  let svg = `<svg viewBox="0 0 ${W} ${H + 24}" class="chart">`;
  data.forEach((x, i) => {
    const n = x.s ? x.s.n : 0;
    const bh = n / maxN * (H - 20);
    svg += `<rect x="${i * bw + 3}" y="${H - bh}" width="${bw - 6}" height="${bh}" rx="4" class="cbar ${i === 13 ? 'today' : ''}"/>`;
    const lbl = x.k.slice(8);
    svg += `<text x="${i * bw + bw / 2}" y="${H + 16}" class="clbl">${+lbl}</text>`;
  });
  const pts = data.map((x, i) => x.s && x.s.med != null ? [i * bw + bw / 2, 10 + (x.s.med / maxMed) * (H - 30)] : null);
  const path = pts.filter(Boolean).map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  if (path) svg += `<path d="${path}" class="cline"/>`;
  pts.forEach(p => { if (p) svg += `<circle cx="${p[0]}" cy="${p[1]}" r="3.5" class="cdot"/>`; });
  svg += '</svg>';
  return h('div', {},
    h('div', { html: svg }),
    h('div', { class: 'legend' }, h('span', {}, h('i', { class: 'lg-bar' }), 'Liczba zadań'), h('span', {}, h('i', { class: 'lg-line' }), 'Typowy czas (wyżej = szybciej)')));
}

function statsScreen() {
  setScreen(page('stats', h('h2', { class: 'title' }, 'Postępy'), ...statsView(liveState)));
}

register('stats', statsScreen);
