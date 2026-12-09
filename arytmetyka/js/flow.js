// "Graj dalej": wybór najlepszego następnego kroku, żeby kolejność była naturalna.
import { state } from './state.js';
import { TRACKS } from './levels.js';
import { isUnlocked, gameUnlocked, variantUnlocked, GAMES } from './rewards.js';
import { weakFacts } from './adaptive.js';

const stars = id => (state.levels[id] || {}).stars || 0;

export function frontier(trackId) {
  const lv = TRACKS[trackId].levels.filter(l => isUnlocked(l.id));
  return lv.find(l => stars(l.id) < 2) || lv.find(l => stars(l.id) < 3) || null;
}

export function recommend() {
  // co kilka treningów – minigra jako nagroda
  if (state.flow.sinceGame >= 3) {
    const g = Object.values(GAMES).filter(g => gameUnlocked(g.id));
    if (g.length) {
      g.sort((x, y) => plays(x.id) - plays(y.id));
      const v = ['mix', 'md', 'as'].find(variantUnlocked) || 'as';
      return { type: 'game', id: g[0].id, variant: v, reason: 'Nagroda za trening!' };
    }
  }
  // co jakiś czas – powtórka słabych działań
  const weak = weakFacts();
  if (weak.length >= 12 && state.totals.sessions % 4 === 3) {
    return { type: 'level', id: 'REV', reason: `${weak.length} działań czeka na powtórkę` };
  }
  const a = frontier('A'), b = frontier('B');
  let pick;
  if (a && b) pick = state.flow.lastTrack === 'A' ? b : a;
  else pick = a || b;
  if (pick) {
    const s = stars(pick.id);
    return { type: 'level', id: pick.id, reason: s === 0 ? 'Nowy poziom' : s === 1 ? 'Zdobądź 2. gwiazdkę' : 'Powalcz o 3 gwiazdki' };
  }
  if (weak.length >= 6) return { type: 'level', id: 'REV', reason: 'Powtórka słabych działań' };
  return { type: 'game', id: 'escape', variant: 'mix', reason: 'Pobij swój rekord!' };
}

function plays(gameId) {
  return Object.entries(state.games).filter(([k]) => k.startsWith(gameId + ':')).reduce((s, [, g]) => s + (g.plays || 0), 0);
}
