// Minigry: Ucieczka przed czasem (6 odpowiedzi), Sprint 60 s, Trzy życia.
import { h, fitProblem, setScreen, sheet, numpad, bindKeys, confirmBox, floatText, pop, countUp, confetti, fmtSec, sfx, vibrate } from '../ui.js';
import { state, save } from '../state.js';
import { VARIANT_NAME } from '../levels.js';
import { makeEngine, expectedMs, fmtStage, MAX_STAGE } from '../ladder.js';
import { record } from '../adaptive.js';
import { makeChoices } from '../choices.js';
import { buildHint } from '../hints.js';
import { GAMES, RANKS, rankFor, gameUnlocked, variantUnlocked, variantNeed, starsTotal, addXp, checkAchievements, levelInfo } from '../rewards.js';
import { go, startPlay, setLeaveGuard } from '../nav.js';
import { afterSession } from '../sync.js';
import { showRewards } from './rewardsui.js';

const gkey = (id, v) => `${id}:${v}`;
const gstat = (id, v) => state.games[gkey(id, v)] || { best: 0, rank: 0, plays: 0 };

// ---------- wybór wariantu ----------
export function openGame(id, preferVariant) {
  const g = GAMES[id];
  if (!gameUnlocked(id)) {
    sheet(h('div', { class: 'level-sheet' }, h('div', { class: 'ls-ex' }, '🔒'), h('h3', {}, g.name), h('p', {}, g.desc),
      h('p', { class: 'locked-msg' }, `Zbierz ${g.needStars} gwiazdek w treningach, żeby odblokować. Masz ${starsTotal()}.`)));
    return;
  }
  let s;
  const variants = ['as', 'md', 'mix'].map(v => {
    const un = variantUnlocked(v), st = gstat(id, v);
    return h('button', { class: `variant ${un ? '' : 'locked'} ${preferVariant === v ? 'pref' : ''}`, disabled: !un, onClick: () => { s.close(); startPlay(() => runGame(id, v)); } },
      h('div', {}, h('b', {}, VARIANT_NAME[v]), h('small', { class: 'muted' }, un ? (st.plays ? `Rekord: ${st.best} ${g.unit}` : 'Jeszcze nie grane') : variantNeed(v))),
      un ? h('span', { class: `rank-chip ${RANKS[st.rank].cls}` }, st.rank ? RANKS[st.rank].icon : '▶') : h('span', {}, '🔒'));
  });
  // drabinka pokazuje najlepszy wynik ze wszystkich wariantów
  const stats = ['as', 'md', 'mix'].map(v => gstat(id, v));
  const myRank = Math.max(0, ...stats.map(x => x.rank || 0));
  const myBest = Math.max(0, ...stats.map(x => x.best || 0));
  const ladder = h('div', { class: 'ladder' }, ...g.ranks.map((t, i) => {
    const r = i + 1;
    const cls = [RANKS[r].cls, r <= myRank ? 'got' : '', r === myRank ? 'cur' : '', r === myRank + 1 ? 'next' : ''].join(' ');
    return h('div', { class: `rung ${cls}` }, h('span', {}, RANKS[r].icon), h('small', {}, `${t}`));
  }));
  const unitWord = g.unit === 'pkt' ? 'pkt' : 'zadań';
  const info = myRank >= 5
    ? h('p', { class: 'ladder-info muted' }, 'Twoja ranga: ', h('b', {}, 'Mistrz 👑'), ' – najwyższa!')
    : h('p', { class: 'ladder-info muted' },
      'Twoja ranga: ', h('b', {}, myRank ? RANKS[myRank].name : 'jeszcze żadna'), ' · ',
      `do rangi ${RANKS[myRank + 1].name}: `, h('b', {}, `${g.ranks[myRank] - myBest} ${unitWord}`));
  s = sheet(h('div', { class: 'level-sheet' },
    h('div', { class: 'ls-ex' }, g.icon), h('h3', {}, g.name), h('p', { class: 'muted' }, g.desc),
    ladder, info,
    h('div', { class: 'variants' }, ...variants)));
}

// ---------- silnik gry ----------
const CFG = {
  escape: { choice: true, near: 0.75 },
  sprint: { choice: false, near: 0.65 },
  lives: { choice: false, near: 0.7 },
};
// Ucieczka: bonus czasu za dobrą odpowiedź zależy od trudności zadania
// i maleje ze 100% do 10% w ciągu 5 minut gry – nie da się grać w nieskończoność.
const ESC_START = 25, ESC_MAX = 45, ESC_PENALTY = 4, ESC_DECAY_S = 300;
const escFactor = elapsed => Math.max(0.1, 1 - 0.9 * Math.min(1, elapsed / ESC_DECAY_S));
const pointsFor = (stage, combo) => Math.round(10 * stage * (1 + Math.min(combo, 10) * 0.1));

function runGame(id, variant) {
  const g = GAMES[id], cfg = CFG[id];
  const eng = makeEngine(variant, { near: cfg.near, warmup: 6 });
  const xpBefore = state.xp, lvlBefore = levelInfo().level;
  let score = 0, correct = 0, combo = 0, bestCombo = 0, elapsed = 0, shownStage = 1;
  let lives = 3, timeLeft = id === 'escape' ? ESC_START : 60;
  let cur = null, input = '', t0 = 0, locked = true, over = false, choiceEls = [];
  const mistakes = [];

  const scoreEl = h('b', { class: 'g-score' }, '0');
  const tierEl = h('span', { class: 'g-tier' }, 'Trudność 1,0');
  const factorEl = h('div', { class: 'g-factor' });
  const statusEl = h('div', { class: 'g-status' });
  const timeBar = h('i');
  const comboEl = h('div', { class: 'combo' });
  const card = h('div', { class: 'qcard' });
  const bottom = h('div', { class: 'play-bottom' });
  const root = h('div', { class: `play game game-${id}` },
    h('div', { class: 'play-top' },
      h('button', { class: 'x', onClick: () => askQuit() }, '✕'),
      h('div', { class: 'g-head' }, tierEl, scoreEl), statusEl),
    h('div', { class: 'bar time' }, timeBar),
    id === 'escape' ? factorEl : null,
    comboEl, card, bottom);
  setScreen(root, { anim: 'up' });

  let ansBox;
  if (cfg.choice) {
    bottom.append(h('div', { class: 'choices' }));
  } else {
    ansBox = h('div', { class: 'answer empty' });
    bottom.append(ansBox, numpad({ onDigit: digit, onDel: del, onEnter: enter }));
  }
  const unbind = bindKeys(cfg.choice
    ? { onChoice: i => choiceEls[i] && choiceEls[i].click(), onEsc: () => askQuit() }
    : { onDigit: digit, onDel: del, onEnter: enter, onEsc: () => askQuit() });
  setLeaveGuard(() => askQuit());

  let paused = false;
  async function askQuit() {
    if (over) return;
    paused = true;
    const ok = await confirmBox('Zakończyć grę?', 'Wynik z tej rozgrywki nie zostanie zapisany.', 'Zakończ', 'Graj dalej');
    paused = false; last = performance.now();
    if (ok) { over = true; cleanup(); save(); go('home'); }
  }
  function cleanup() { unbind(); setLeaveGuard(null); }

  function drawStatus() {
    if (id === 'lives') statusEl.innerHTML = [0, 1, 2].map(i => `<span class="heart ${i < lives ? '' : 'lost'}">❤</span>`).join('');
    else statusEl.textContent = Math.ceil(timeLeft) + ' s';
    if (id === 'lives') timeBar.parentElement.style.visibility = 'hidden';
  }

  function pickProblem() { return eng.next(); }

  function drawStage() {
    tierEl.textContent = `Trudność ${fmtStage(eng.cap)}`;
    const st = eng.stageOf();
    if (st > shownStage) { shownStage = st; banner(`Trudność ${st}!`); sfx.levelUp(); pop(tierEl, 'pop'); }
    else if (st < shownStage) shownStage = st;
  }

  function nextQuestion() {
    if (over) return;
    cur = pickProblem();
    card.className = 'qcard';
    card.innerHTML = '';
    card.append(h('div', { class: 'problem' }, h('span', {}, cur.text), h('span', { class: 'eq' }, '='), h('span', { class: 'q' }, '?')));
    fitProblem(card, cur.ans);
    pop(card, 'q-in');
    if (cfg.choice) {
      const box = bottom.querySelector('.choices');
      box.innerHTML = '';
      choiceEls = makeChoices(cur).map(n => h('button', { class: 'choice', onPointerdown: e => { e.preventDefault(); choose(n, e.currentTarget); }, onClick: e => { if (e.detail === 0) choose(n, e.currentTarget); } }, String(n)));
      box.append(...choiceEls);
    } else { input = ''; drawAnswer(); ansBox.className = 'answer empty'; }
    locked = false;
    t0 = performance.now();
  }

  function digit(d) {
    if (locked) return;
    if (input.length >= 4) return;
    if (input === '0') input = '';
    input += d; sfx.tap(); drawAnswer();
  }
  function del() { if (locked || !input) return; input = input.slice(0, -1); sfx.del(); drawAnswer(); }
  function drawAnswer() { ansBox.textContent = input; ansBox.classList.toggle('empty', !input); const k = root.querySelector('.key-ok'); if (k) k.classList.toggle('ready', !!input); }
  function enter() { if (locked || !input) return; answer(parseInt(input, 10) === cur.ans, ansBox); }
  function choose(n, el) { if (locked) return; answer(n === cur.ans, el); }

  function answer(ok, el) {
    locked = true;
    const ms = performance.now() - t0;
    if (!cfg.choice) record(cur, ok, ms);
    eng.answer(cur, ok, ms);
    const r = el.getBoundingClientRect(), a = root.getBoundingClientRect();
    const fx = r.left - a.left + r.width / 2, fy = r.top - a.top - 6;
    card.querySelector('.q').textContent = cur.ans;
    if (ok) {
      correct++; combo++; bestCombo = Math.max(bestCombo, combo);
      const gain = id === 'sprint' ? 1 : pointsFor(cur.stage, combo);
      score += gain;
      scoreEl.textContent = score; pop(scoreEl);
      el.classList.add('good'); card.classList.add('good');
      sfx.correct(combo); vibrate(12);
      if (id === 'escape') {
        const b = Math.round(expectedMs(cur.stage, cur.op) / 1000 * 1.2 * escFactor(elapsed) * 10) / 10;
        timeLeft = Math.min(ESC_MAX, timeLeft + b);
        floatText(`+${b.toFixed(1).replace('.', ',')} s`, fx, fy, 'time');
        setTimeout(() => floatText(`+${gain}`, scoreEl.getBoundingClientRect().left - a.left + 20, 40, 'xp'), 120);
      } else floatText(`+${gain}`, fx, fy, 'xp');
      comboEl.innerHTML = combo >= 3 ? `<span class="flame">🔥</span>${combo}` : '';
      if (combo >= 3) pop(comboEl);
      drawStage();
      setTimeout(nextQuestion, cfg.choice ? 260 : 330);
    } else {
      combo = 0; comboEl.innerHTML = '';
      mistakes.push(cur);
      drawStage();
      el.classList.add('bad'); pop(el, 'shake'); card.classList.add('bad');
      sfx.wrong(); vibrate([30, 40, 30]);
      if (cfg.choice) {
        choiceEls.find(c => +c.textContent === cur.ans)?.classList.add('reveal');
        timeLeft -= ESC_PENALTY;
        floatText(`−${ESC_PENALTY} s`, fx, fy, 'bad');
      } else {
        ansBox.textContent = `${input} → ${cur.ans}`;
      }
      if (id === 'lives') {
        lives--; drawStatus();
        const hearts = statusEl.querySelectorAll('.heart'); if (hearts[lives]) pop(hearts[lives], 'shake');
        if (lives <= 0) return setTimeout(endGame, 900);
      }
      if (id === 'escape' && timeLeft <= 0) return setTimeout(endGame, 600);
      setTimeout(nextQuestion, cfg.choice ? 900 : 1200);
    }
  }

  function banner(text) {
    const b = h('div', { class: 'banner' }, text);
    root.append(b); setTimeout(() => b.remove(), 1300);
  }

  // ---------- czas ----------
  let last = performance.now(), lastTick = 99;
  function loop(now) {
    if (over) return;
    const dt = Math.min(0.25, (now - last) / 1000); last = now; // po powrocie do karty nie zabieraj czasu
    if (!paused && id === 'lives') elapsed += dt;
    if (!paused && id !== 'lives') {
      timeLeft -= dt; elapsed += dt;
      if (id === 'escape') factorEl.textContent = `Czas za dobrą odpowiedź: ${Math.round(escFactor(elapsed) * 100)}%`;
      const max = id === 'escape' ? ESC_MAX : 60;
      timeBar.style.width = Math.max(0, timeLeft / max * 100) + '%';
      root.classList.toggle('hurry', timeLeft < 5);
      const sec = Math.ceil(timeLeft);
      if (sec !== lastTick) { lastTick = sec; drawStatus(); if (timeLeft < 5 && timeLeft > 0) sfx.tick(); }
      if (timeLeft <= 0) { timeLeft = 0; drawStatus(); return endGame(); }
    }
    requestAnimationFrame(loop);
  }

  // ---------- odliczanie i start ----------
  function countdown() {
    drawStatus();
    timeBar.style.width = '100%';
    const c = h('div', { class: 'countdown' });
    root.append(c);
    let n = 3;
    const step = () => {
      if (over) return c.remove();
      if (n === 0) { c.remove(); sfx.whoosh(); last = performance.now(); nextQuestion(); requestAnimationFrame(loop); return; }
      c.textContent = n; pop(c, 'cd'); sfx.tick(); sfx.tap();
      n--; setTimeout(step, 650);
    };
    step();
  }

  // ---------- koniec ----------
  function endGame() {
    if (over) return;
    over = true; locked = true;
    cleanup();
    sfx.over();
    const k = gkey(id, variant);
    const st = state.games[k] || (state.games[k] = { best: 0, rank: 0, plays: 0, last: [] });
    const oldBest = st.best, oldRank = st.rank;
    st.plays++;
    st.last = [...(st.last || []), score].slice(-10);
    st.best = Math.max(st.best, score);
    st.rank = Math.max(st.rank, rankFor(id, score));
    const rankUp = st.rank - oldRank;
    state.flow.sinceGame = 0;
    const xpGain = (id === 'sprint' ? score * 2 : Math.round(score / 10)) + rankUp * 30;
    addXp(xpGain);
    const achs = checkAchievements();
    save(); afterSession();
    st.peak = Math.max(st.peak || 0, eng.peak);
    save();
    setTimeout(() => gameOver({ id, variant, score, correct, bestCombo, oldBest, rankUp, rank: st.rank, xp: state.xp - xpBefore, lvlBefore, achs, mistakes, peak: eng.peak, secs: Math.round(elapsed) }), 700);
  }

  countdown();
}

function gameOver({ id, variant, score, correct, bestCombo, oldBest, rankUp, rank, xp, lvlBefore, achs, mistakes, peak, secs }) {
  const g = GAMES[id];
  const record = score > oldBest && oldBest > 0;
  const first = oldBest === 0 && score > 0;
  const scoreEl = h('b', { class: 'go-score' }, '0');
  const xpEl = h('b', {}, '0');
  const nextRank = g.ranks[rank];
  const uniq = [...new Map(mistakes.map(m => [m.key, m])).values()];
  const root = h('div', { class: 'summary' },
    h('div', { class: 'sum-title' }, record ? 'Nowy rekord!' : 'Koniec gry'),
    h('div', { class: 'muted' }, `${g.name} · ${VARIANT_NAME[variant]}`),
    h('div', { class: `score-ring ${record || first ? 'gold' : ''}` }, scoreEl, h('small', {}, g.unit)),
    h('div', { class: `rank-badge ${RANKS[rank].cls} ${rankUp ? 'new' : ''}` }, h('span', {}, RANKS[rank].icon), h('b', {}, rank ? RANKS[rank].name : 'Bez rangi')),
    nextRank ? h('p', { class: 'next-goal' }, `Do rangi ${RANKS[rank + 1].name}: ${nextRank} ${g.unit}`) : h('p', { class: 'next-goal' }, 'Najwyższa ranga zdobyta! 👑'),
    h('div', { class: 'tiles' },
      h('div', { class: 'tile' }, h('small', {}, 'Dobre'), h('b', {}, correct)),
      h('div', { class: 'tile' }, h('small', {}, 'Max trudność'), h('b', {}, fmtStage(peak))),
      h('div', { class: 'tile gold' }, h('small', {}, 'Zdobyte XP'), h('div', {}, '+', xpEl))),
    uniq.length ? h('div', { class: 'mistakes' }, h('small', {}, 'Do poćwiczenia (kliknij, żeby zobaczyć jak):'),
      h('div', { class: 'chips' }, ...uniq.slice(0, 10).map(m => h('button', { class: 'chip', onClick: () => hintSheet(m) }, `${m.text} = ${m.ans}`)))) : null,
    h('div', { class: 'sum-btns' },
      h('button', { class: 'btn btn-ghost grow', onClick: () => go('home') }, 'Wróć'),
      h('button', { class: 'btn btn-primary grow', onClick: () => startPlay(() => runGame(id, variant)) }, 'Zagraj jeszcze raz')));
  setScreen(root, { anim: 'up' });
  setTimeout(() => countUp(scoreEl, 0, score, 1000, true), 300);
  setTimeout(() => countUp(xpEl, 0, xp, 800), 900);
  if (rankUp) setTimeout(() => { sfx.rank(); confetti({ gold: true, count: 120 }); }, 1400);
  else if (record || first) setTimeout(() => { sfx.levelUp(); confetti({ count: 80 }); }, 1400);
  setTimeout(() => showRewards({ lvlBefore, achs }), 2200);
}

export function hintSheet(p) {
  const hint = buildHint(p);
  sheet(h('div', { class: 'qcard hint in-sheet' },
    h('div', { class: 'hint-head' }, h('div', { class: 'problem small' }, h('span', {}, p.text), h('span', { class: 'eq' }, '='), h('span', { class: 'q good' }, p.ans))),
    hint.visual ? h('div', { class: 'visual', html: hint.visual }) : null,
    h('ol', { class: 'steps' }, ...hint.steps.map((s, i) => h('li', { html: s, style: { animationDelay: (0.1 + i * 0.35) + 's' } })))));
  requestAnimationFrame(() => fitProblem(document.querySelector('.sheet .qcard')));
}
