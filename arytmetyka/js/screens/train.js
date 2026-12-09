// Trening na poziomie: wpisywanie wyniku, podpowiedź po błędzie, powtórka błędnych, podsumowanie.
import { h, fitProblem, setScreen, numpad, bindKeys, confirmBox, floatText, pop, countUp, confetti, starIcon, toast, fmtSec, sfx, vibrate } from '../ui.js';
import { state, save, median } from '../state.js';
import { LEVELS, TRACKS } from '../levels.js';
import { makePicker, record, M, M_NAME } from '../adaptive.js';
import { buildHint } from '../hints.js';
import { starsFor, addXp, checkAchievements, levelInfo } from '../rewards.js';
import { go, startPlay, setLeaveGuard } from '../nav.js';
import { afterSession } from '../sync.js';
import { showRewards } from './rewardsui.js';

export function startTraining(levelId) {
  startPlay(() => runTraining(levelId));
}

function runTraining(levelId) {
  const lvl = LEVELS[levelId];
  const total = levelId === 'REV' ? Math.min(25, state.settings.sessionLen) : state.settings.sessionLen;
  const next = makePicker(levelId);
  const xpBefore = state.xp, lvlBefore = levelInfo().level;

  let shown = 0, mainDone = 0, mainOk = 0, combo = 0, sessionXp = 0;
  const mainTimes = [];
  const retries = []; // { p, due }
  const newlyMastered = [];
  let cur = null, isRetry = false, input = '', t0 = 0, mode = 'ask', locked = false;

  // ---------- układ ----------
  const progress = h('i');
  const comboEl = h('div', { class: 'combo' });
  const quit = h('button', { class: 'x', onClick: () => askQuit() }, '✕');
  const card = h('div', { class: 'qcard' });
  const ansBox = h('div', { class: 'answer' });
  const prompt = h('div', { class: 'prompt' });
  const pad = numpad({ onDigit: digit, onDel: del, onEnter: enter });
  const root = h('div', { class: 'play' },
    h('div', { class: 'play-top' }, quit, h('div', { class: 'bar big' }, progress), comboEl),
    card, h('div', { class: 'play-bottom' }, prompt, ansBox, pad));
  setScreen(root, { anim: 'up' });
  const unbind = bindKeys({ onDigit: digit, onDel: del, onEnter: enter, onEsc: () => askQuit() });
  setLeaveGuard(() => askQuit());

  async function askQuit() {
    const ok = await confirmBox('Przerwać trening?', 'Ćwiczone działania się zapiszą, ale gwiazdki można zdobyć tylko po skończeniu.', 'Przerwij', 'Graj dalej');
    if (ok) { cleanup(); save(); go('home'); }
  }
  function cleanup() { unbind(); setLeaveGuard(null); }

  function digit(d) {
    if (locked) return;
    const max = String(cur.ans).length + 1;
    if (input.length >= Math.max(3, max)) return;
    if (input === '0') input = '';
    input += d; sfx.tap(); drawAnswer();
  }
  function del() { if (locked || !input) return; input = input.slice(0, -1); sfx.del(); drawAnswer(); }
  function drawAnswer() {
    ansBox.textContent = input || '';
    ansBox.classList.toggle('empty', !input);
    root.querySelector('.key-ok').classList.toggle('ready', !!input);
  }

  // ---------- kolejne zadanie ----------
  function nextQuestion() {
    const dueIdx = retries.findIndex(r => r.due <= shown);
    if (dueIdx >= 0) { cur = retries.splice(dueIdx, 1)[0].p; isRetry = true; }
    else if (mainDone < total) { cur = next(); isRetry = false; }
    else if (retries.length) { cur = retries.shift().p; isRetry = true; }
    else return finish();
    shown++;
    mode = 'ask'; input = ''; locked = false;
    root.classList.remove('hinting');
    card.className = 'qcard';
    card.innerHTML = '';
    card.append(...[
      isRetry ? h('div', { class: 'retry-tag' }, '↻ Jeszcze raz') : null,
      h('div', { class: 'problem' }, h('span', {}, cur.text), h('span', { class: 'eq' }, '='), h('span', { class: 'q' }, '?'))].filter(Boolean));
    fitProblem(card, cur.ans);
    pop(card, 'q-in');
    prompt.textContent = '';
    ansBox.className = 'answer empty';
    drawAnswer();
    t0 = performance.now();
  }

  function updateTop() {
    progress.style.width = (mainDone / total * 100) + '%';
    comboEl.innerHTML = combo >= 3 ? `<span class="flame">🔥</span>${combo}` : '';
    if (combo >= 3) pop(comboEl);
  }

  // ---------- sprawdzanie ----------
  function enter() {
    if (locked || !input) return;
    if (mode === 'hint') return checkCopy();
    const ms = performance.now() - t0;
    const val = parseInt(input, 10);
    const ok = val === cur.ans;
    const res = record(cur, ok, ms);
    if (res && res.after >= M.MASTER && res.before < M.MASTER) newlyMastered.push({ text: cur.text, ans: cur.ans, gold: res.after === M.GOLD });
    if (!isRetry) { mainDone++; if (ok) { mainOk++; mainTimes.push(ms); } }

    if (ok) {
      combo++;
      let xp = isRetry ? 1 : 2;
      if (!isRetry && ms <= lvl.fast) xp++;
      sessionXp += xp;
      locked = true;
      ansBox.classList.add('good'); pop(ansBox, 'pop');
      card.querySelector('.q').textContent = cur.ans;
      card.classList.add('good');
      sfx.correct(combo); vibrate(15);
      const r = ansBox.getBoundingClientRect(), a = root.getBoundingClientRect();
      floatText(`+${xp} XP`, r.left - a.left + r.width / 2, r.top - a.top - 10, 'xp');
      updateTop();
      setTimeout(nextQuestion, 420);
    } else {
      combo = 0; updateTop();
      locked = true;
      ansBox.classList.add('bad'); pop(ansBox, 'shake');
      sfx.wrong(); vibrate([30, 40, 30]);
      setTimeout(() => showHint(), 550);
    }
  }

  function showHint() {
    mode = 'hint'; locked = false;
    const hint = buildHint(cur);
    card.className = 'qcard hint';
    card.innerHTML = '';
    const steps = h('ol', { class: 'steps' }, ...hint.steps.map((s, i) => h('li', { html: s, style: { animationDelay: (0.15 + i * 0.45) + 's' } })));
    card.append(
      h('div', { class: 'hint-head' }, h('span', { class: 'muted' }, 'Zobacz, jak to policzyć'),
        h('div', { class: 'problem small' }, h('span', {}, cur.text), h('span', { class: 'eq' }, '='), h('span', { class: 'q good' }, cur.ans))),
      ...(hint.visual ? [h('div', { class: 'visual', html: hint.visual })] : []),
      steps);
    fitProblem(card);
    pop(card, 'q-in');
    root.classList.add('hinting');
    [...steps.children].forEach((li, i) => setTimeout(() => { if (li.isConnected) li.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, (0.25 + i * 0.45) * 1000));
    prompt.innerHTML = `Wpisz wynik <b>${cur.ans}</b>, żeby iść dalej`;
    input = ''; ansBox.className = 'answer empty'; drawAnswer();
  }

  function checkCopy() {
    if (parseInt(input, 10) === cur.ans) {
      state.totals.hints++;
      sfx.correct(0);
      retries.push({ p: cur, due: shown + 2 + Math.floor(Math.random() * 2) });
      locked = true; ansBox.classList.add('good');
      setTimeout(nextQuestion, 300);
    } else {
      sfx.wrong(); pop(ansBox, 'shake'); input = ''; drawAnswer();
    }
  }

  // ---------- koniec ----------
  function finish() {
    cleanup();
    const acc = mainOk / total;
    const medMs = mainTimes.length ? median(mainTimes) : Infinity;
    const got = starsFor(acc, medMs, lvl.fast);
    const ls = state.levels[levelId] || (state.levels[levelId] = { stars: 0, plays: 0, bestAcc: 0, bestMed: null });
    const oldStars = ls.stars;
    ls.plays++;
    ls.stars = Math.max(ls.stars, got);
    ls.bestAcc = Math.max(ls.bestAcc, acc);
    if (isFinite(medMs)) ls.bestMed = ls.bestMed ? Math.min(ls.bestMed, medMs) : medMs;
    const newStars = ls.stars - oldStars;

    state.totals.sessions++;
    if (acc === 1) state.totals.perfect++;
    if (lvl.track) state.flow.lastTrack = lvl.track;
    state.flow.sinceGame++;
    const bonus = 10 + newStars * 15;
    const lvlUp = addXp(sessionXp + bonus);
    const achs = checkAchievements();
    save();
    afterSession();

    summary({ levelId, acc, medMs, got, oldStars, xp: state.xp - xpBefore, lvlBefore, achs, lvlUp, newlyMastered });
  }

  updateTop();
  nextQuestion();
}

function summary({ levelId, acc, medMs, got, oldStars, xp, lvlBefore, achs, newlyMastered }) {
  const lvl = LEVELS[levelId];
  const titles = got === 3 ? 'Perfekcyjnie!' : got === 2 ? 'Świetnie!' : got === 1 ? 'Dobra robota!' : 'Dobry trening!';
  const starsEl = h('div', { class: 'big-stars' }, starIcon(false, 'xl'), starIcon(false, 'xl'), starIcon(false, 'xl'));
  const xpEl = h('b', {}, '0');
  const sec = (lvl.fast / 1000).toFixed(1).replace('.', ',');
  let nextGoal = null;
  const best = Math.max(got, oldStars);
  if (best === 0) nextGoal = 'Do 1. gwiazdki: celność 70%. Dasz radę!';
  else if (best === 1) nextGoal = 'Do 2. gwiazdki: celność 85%.';
  else if (best === 2) nextGoal = `Do 3. gwiazdki: celność 95% i mediana poniżej ${sec} s.`;

  const root = h('div', { class: 'summary' },
    h('div', { class: 'sum-title' }, titles),
    h('div', { class: 'muted' }, lvl.name),
    starsEl,
    h('div', { class: 'tiles' },
      h('div', { class: 'tile' }, h('small', {}, 'Celność'), h('b', {}, Math.round(acc * 100) + '%')),
      h('div', { class: 'tile' }, h('small', {}, 'Typowy czas'), h('b', {}, isFinite(medMs) ? fmtSec(medMs / 100) : '–')),
      h('div', { class: 'tile gold' }, h('small', {}, 'Zdobyte XP'), h('div', {}, '+', xpEl))),
    newlyMastered.length ? h('div', { class: 'mastered' },
      h('small', {}, `Nowe opanowane działania (${newlyMastered.length})`),
      h('div', { class: 'chips' }, ...newlyMastered.slice(0, 12).map(m => h('span', { class: `chip ${m.gold ? 'gold' : ''}` }, `${m.text} = ${m.ans}`)))) : null,
    nextGoal ? h('p', { class: 'next-goal' }, nextGoal) : null,
    h('div', { class: 'sum-btns' },
      h('button', { class: 'btn btn-ghost grow', onClick: () => startTraining(levelId) }, 'Jeszcze raz'),
      h('button', { class: 'btn btn-primary grow', onClick: () => go('home') }, 'Dalej')),
  );
  setScreen(root, { anim: 'up' });
  sfx.complete();

  const st = starsEl.querySelectorAll('.star');
  for (let i = 0; i < got; i++) setTimeout(() => {
    st[i].classList.add('on', 'burst'); sfx.star(i); vibrate(20);
    if (i === 2) confetti({ gold: true });
  }, 500 + i * 450);
  setTimeout(() => countUp(xpEl, 0, xp, 900, true), 600 + got * 450);
  if (got > oldStars && got < 3) setTimeout(() => confetti({ count: 50 }), 500 + got * 450);
  setTimeout(() => showRewards({ lvlBefore, achs }), 1700 + got * 450);
}
