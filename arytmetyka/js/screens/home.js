import { h, setScreen, sheet, starIcon, sfx } from '../ui.js';
import { state, teacher } from '../state.js';
import { TRACKS, LEVELS } from '../levels.js';
import { isUnlocked, trackStars, GAMES, gameUnlocked, RANKS, starsTotal } from '../rewards.js';
import { recommend } from '../flow.js';
import { weakFacts } from '../adaptive.js';
import { go, register } from '../nav.js';
import { page } from './common.js';
import { startTraining } from './train.js';
import { openGame } from './games.js';
import { openTrain, trainRecord } from './free.js';
import { MODE_NAME, MODE_ICON, fmtStage } from '../ladder.js';

const stars = id => (state.levels[id] || {}).stars || 0;
const starRow = (n, cls = '') => h('span', { class: `stars ${cls}` }, starIcon(n >= 1), starIcon(n >= 2), starIcon(n >= 3));

function hello() {
  const hr = new Date().getHours();
  const name = state.profile.name ? `, ${state.profile.name}` : '';
  return (hr < 12 ? 'Dzień dobry' : hr < 18 ? 'Cześć' : 'Dobry wieczór') + name + '!';
}

function homeScreen() {
  const rec = recommend();
  let recTitle, recSub, recIcon, recAction;
  if (rec.type === 'level') {
    const l = LEVELS[rec.id];
    recTitle = l.name; recSub = rec.reason; recIcon = l.track ? TRACKS[l.track].icon : '↻';
    recAction = () => startTraining(rec.id);
  } else {
    const g = GAMES[rec.id];
    recTitle = g.name; recSub = rec.reason; recIcon = g.icon;
    recAction = () => openGame(rec.id, rec.variant);
  }

  const cont = h('button', { class: 'continue-card', onClick: () => { sfx.whoosh(); recAction(); } },
    h('div', { class: 'cc-icon' }, recIcon),
    h('div', { class: 'cc-text' }, h('small', {}, recSub), h('b', {}, recTitle)),
    h('div', { class: 'cc-go' }, 'Graj dalej ›'));

  const tracks = Object.values(TRACKS).map(t => {
    const total = t.levels.length * 3, got = trackStars(t.id);
    const done = t.levels.filter(l => stars(l.id) >= 1).length;
    return h('button', { class: `track-card track-${t.id}`, onClick: () => { sfx.tap(); go('track/' + t.id); } },
      h('div', { class: 'tc-icon' }, t.icon),
      h('div', { class: 'tc-body' },
        h('b', {}, t.name),
        h('small', { class: 'muted' }, `Zaliczone: ${done} z ${t.levels.length}`),
        h('div', { class: 'bar' }, h('i', { style: { width: (got / total * 100) + '%' } }))),
      h('div', { class: 'tc-stars' }, starIcon(true, 'sm'), `${got}/${total}`));
  });

  const games = Object.values(GAMES).map(g => {
    const un = gameUnlocked(g.id);
    const best = Math.max(0, ...Object.entries(state.games).filter(([k]) => k.startsWith(g.id + ':')).map(([, v]) => v.rank || 0));
    return h('button', { class: `game-card ${un ? '' : 'locked'}`, onClick: () => { sfx.tap(); openGame(g.id); } },
      h('div', { class: 'gc-icon' }, un ? g.icon : '🔒'),
      h('b', {}, g.name),
      un ? h('small', { class: `rank-chip ${RANKS[best].cls}` }, best ? `${RANKS[best].icon} ${RANKS[best].name}` : 'Bez rangi')
        : h('small', { class: 'muted' }, `${starsTotal()}/${g.needStars} ⭐`));
  });

  const weak = weakFacts().length;
  const rev = weak >= 4 ? h('button', { class: 'rev-card', onClick: () => startTraining('REV') },
    h('span', {}, '↻'), h('div', {}, h('b', {}, 'Powtórka słabych działań'), h('small', { class: 'muted' }, `${weak} do utrwalenia`))) : null;

  const trains = ['add', 'sub', 'mul', 'div', 'as', 'md', 'mix'].map(m => {
    const r = trainRecord(m);
    return h('button', { class: `train-tile t-${m}`, onClick: () => { sfx.whoosh(); openTrain(m); } },
      h('span', { class: 'tt-ic' }, MODE_ICON[m]),
      h('small', {}, MODE_NAME[m]),
      r.best ? h('span', { class: 'tt-rec' }, `⚡ ${fmtStage(r.best)}`) : null);
  });

  setScreen(page('home',
    h('h2', { class: 'hello' }, hello()),
    cont,
    h('h3', { class: 'section' }, 'Ścieżki'),
    h('div', { class: 'tracks' }, ...tracks),
    rev,
    h('h3', { class: 'section' }, 'Trenuj'),
    h('p', { class: 'muted small sec-sub' }, 'Ćwicz, ile chcesz. Zaczynasz od łatwych, a trudność rośnie razem z Tobą.'),
    h('div', { class: 'trains' }, ...trains),
    h('h3', { class: 'section' }, 'Minigry'),
    h('div', { class: 'games' }, ...games),
  ));
}

function trackScreen(id) {
  const t = TRACKS[id] || TRACKS.A;
  const rec = recommend();
  const nodes = t.levels.map((l, i) => {
    const un = isUnlocked(l.id), s = stars(l.id);
    const isNext = rec.type === 'level' && rec.id === l.id;
    const off = [0, 1, 2, 1, 0, -1, -2, -1][i % 8];
    return h('div', { class: 'path-row', style: { '--off': off } },
      h('button', {
        class: `node ${un ? '' : 'locked'} ${s >= 3 ? 'gold' : s ? 'done' : ''} ${isNext ? 'next' : ''}`,
        onClick: () => { sfx.tap(); levelSheet(l.id); },
      }, h('span', { class: 'node-in' }, un ? (s >= 3 ? '★' : String(i + 1)) : '🔒'), isNext ? h('span', { class: 'node-tip' }, 'Start') : null),
      h('div', { class: 'node-label' }, h('b', {}, l.name), starRow(s, 'sm')));
  });
  const el = page('home',
    h('div', { class: 'track-head' },
      h('button', { class: 'back', onClick: () => go('home') }, '‹'),
      h('div', {}, h('h2', {}, t.name), h('small', { class: 'muted' }, `${trackStars(t.id)} / ${t.levels.length * 3} gwiazdek`))),
    h('div', { class: `path track-${t.id}` }, ...nodes));
  setScreen(el);
  const nx = el.querySelector('.node.next');
  if (nx) setTimeout(() => nx.scrollIntoView({ block: 'center', behavior: 'smooth' }), 200);
}

export function levelSheet(id) {
  const l = LEVELS[id];
  const un = isUnlocked(id);
  const s = stars(id);
  const st = state.levels[id] || {};
  const prev = l.track && l.index > 0 ? TRACKS[l.track].levels[l.index - 1] : null;
  const sec = (l.fast / 1000).toFixed(1).replace('.', ',');
  let sh;
  sh = sheet(h('div', { class: 'level-sheet' },
    h('div', { class: 'ls-ex' }, l.ex),
    h('h3', {}, l.name),
    starRow(s, 'lg'),
    h('ul', { class: 'goals' },
      h('li', { class: s >= 1 ? 'ok' : '' }, starIcon(s >= 1, 'sm'), 'Celność co najmniej 70%'),
      h('li', { class: s >= 2 ? 'ok' : '' }, starIcon(s >= 2, 'sm'), 'Celność co najmniej 85%'),
      h('li', { class: s >= 3 ? 'ok' : '' }, starIcon(s >= 3, 'sm'), `Celność 95% i mediana czasu poniżej ${sec} s`)),
    st.plays ? h('p', { class: 'muted small' }, `Rozegrane: ${st.plays} · najlepsza celność ${Math.round((st.bestAcc || 0) * 100)}%`) : null,
    un ? h('button', { class: 'btn btn-primary big', onClick: () => { sh.close(); startTraining(id); } }, s ? 'Trenuj' : 'Zaczynamy!')
      : h('p', { class: 'locked-msg' }, `🔒 Zdobądź gwiazdkę w „${prev.name}”, żeby odblokować.`),
  ));
}

register('home', homeScreen);
register('track', trackScreen);
