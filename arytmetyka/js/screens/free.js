// Tryb "Trenuj": swobodny trening wybranego działania bez końca.
// Trudność (pułap) rośnie przy dobrych odpowiedziach i spada przy błędach; łatwe zadania wciąż się przeplatają.
import { h, fitProblem, setScreen, numpad, bindKeys, floatText, pop, countUp, confetti, sfx, vibrate } from '../ui.js';
import { state, save } from '../state.js';
import { record } from '../adaptive.js';
import { buildHint } from '../hints.js';
import { addXp, checkAchievements, levelInfo } from '../rewards.js';
import { makeEngine, expectedMs, fmtStage, MAX_STAGE, MODE_NAME, LADDERS, MODE_OPS } from '../ladder.js';
import { go, startPlay, setLeaveGuard } from '../nav.js';
import { afterSession } from '../sync.js';
import { showRewards } from './rewardsui.js';
import { hintSheet } from './games.js';

export function trainRecord(mode) {
  return (state.train || {})[mode] || { best: 0, plays: 0, answers: 0 };
}

export function openTrain(mode) { startPlay(() => runFree(mode)); }

function runFree(mode) {
  const eng = makeEngine(mode, { near: 0.6, warmup: 8 });
  const rec = trainRecord(mode);
  const xpBefore = state.xp, lvlBefore = levelInfo().level;
  let cur = null, input = '', t0 = 0, locked = false, phase = 'ask';
  let combo = 0, correct = 0, total = 0, sessionXp = 0, shown = 0, recordShown = false;
  const retries = [], wrongCount = new Map(), mistakes = [];

  // ---------- układ ----------
  const capLbl = h('b', {}, 'Trudność 1,0');
  const capBar = h('i');
  const recMark = h('span', { class: 'rec-mark', style: { left: Math.min(100, rec.best / (MAX_STAGE + 1) * 100) + '%' } });
  const xpEl = h('span', { class: 'free-xp' }, '0 XP');
  const stageName = h('small', { class: 'muted stage-name' });
  const comboEl = h('div', { class: 'combo' });
  const card = h('div', { class: 'qcard' });
  const prompt = h('div', { class: 'prompt' });
  const ansBox = h('div', { class: 'answer empty' });
  const pad = numpad({ onDigit: digit, onDel: del, onEnter: enter });
  const root = h('div', { class: 'play free' },
    h('div', { class: 'play-top' },
      h('button', { class: 'x end', onClick: finish }, 'Zakończ'),
      h('div', { class: 'cap' }, h('div', { class: 'cap-row' }, capLbl, xpEl),
        h('div', { class: 'bar cap-bar' }, capBar, rec.best ? recMark : null), stageName),
      comboEl),
    card, h('div', { class: 'play-bottom' }, prompt, ansBox, pad));
  setScreen(root, { anim: 'up' });
  const unbind = bindKeys({ onDigit: digit, onDel: del, onEnter: enter, onEsc: finish });
  setLeaveGuard(finish);

  function drawCap() {
    capLbl.textContent = `Trudność ${fmtStage(eng.cap)}`;
    capBar.style.width = Math.min(100, eng.cap / (MAX_STAGE + 1) * 100) + '%';
    const op = MODE_OPS[mode].length === 1 ? MODE_OPS[mode][0] : null;
    stageName.textContent = op ? LADDERS[op][eng.stageOf() - 1].name : '';
    if (!recordShown && rec.best > 0 && eng.cap > rec.best) {
      recordShown = true; banner('Nowy rekord trudności!'); sfx.rank(); confetti({ gold: true, count: 60 });
    }
  }

  function digit(d) {
    if (locked || phase === 'wrong') return;
    if (input.length >= 4) return;
    if (input === '0') input = '';
    input += d; sfx.tap(); drawAnswer();
  }
  function del() { if (locked || phase === 'wrong' || !input) return; input = input.slice(0, -1); sfx.del(); drawAnswer(); }
  function drawAnswer() {
    ansBox.textContent = input;
    ansBox.classList.toggle('empty', !input && phase !== 'wrong');
    root.querySelector('.key-ok').classList.toggle('ready', !!input || phase === 'wrong');
  }

  function nextQuestion() {
    const due = retries.findIndex(r => r.due <= shown);
    cur = due >= 0 ? retries.splice(due, 1)[0].p : eng.next();
    shown++;
    phase = 'ask'; input = ''; locked = false;
    root.classList.remove('hinting');
    card.className = 'qcard'; card.innerHTML = '';
    card.append(h('div', { class: 'problem' }, h('span', {}, cur.text), h('span', { class: 'eq' }, '='), h('span', { class: 'q' }, '?')));
    fitProblem(card, cur.ans);
    pop(card, 'q-in');
    prompt.textContent = ''; ansBox.className = 'answer empty'; drawAnswer();
    t0 = performance.now();
  }

  function enter() {
    if (locked) return;
    if (phase === 'wrong') return nextQuestion();
    if (!input) return;
    if (phase === 'copy') return checkCopy();
    const ms = performance.now() - t0;
    const ok = parseInt(input, 10) === cur.ans;
    record(cur, ok, ms);
    eng.answer(cur, ok, ms);
    total++;
    if (ok) {
      correct++; combo++;
      let xp = 1 + Math.floor(cur.stage / 3) + (ms <= expectedMs(cur.stage, cur.op) ? 1 : 0);
      if (combo % 10 === 0) xp += 5;
      sessionXp += xp; xpEl.textContent = `${sessionXp} XP`; pop(xpEl);
      locked = true;
      ansBox.classList.add('good'); pop(ansBox, 'pop');
      card.querySelector('.q').textContent = cur.ans; card.classList.add('good');
      sfx.correct(combo); vibrate(12);
      const r = ansBox.getBoundingClientRect(), a = root.getBoundingClientRect();
      floatText(`+${xp} XP`, r.left - a.left + r.width / 2, r.top - a.top - 10, 'xp');
      comboEl.innerHTML = combo >= 3 ? `<span class="flame">🔥</span>${combo}` : '';
      if (combo >= 3) pop(comboEl);
      drawCap();
      setTimeout(nextQuestion, 380);
    } else {
      combo = 0; comboEl.innerHTML = '';
      mistakes.push(cur);
      const n = (wrongCount.get(cur.key) || 0) + 1; wrongCount.set(cur.key, n);
      retries.push({ p: cur, due: shown + 3 });
      sfx.wrong(); vibrate([30, 40, 30]);
      ansBox.classList.add('bad'); pop(ansBox, 'shake');
      drawCap();
      locked = true;
      setTimeout(() => (n >= 2 ? showCopy() : showWrong()), 450);
    }
  }

  // Pierwszy błąd: pokaż wynik i przycisk z podpowiedzią.
  function showWrong() {
    phase = 'wrong'; locked = false;
    card.className = 'qcard bad'; card.innerHTML = '';
    const p = cur;
    card.append(
      h('div', { class: 'problem' }, h('span', {}, p.text), h('span', { class: 'eq' }, '='), h('span', { class: 'q good' }, p.ans)),
      h('div', { class: 'your' }, `Twoja odpowiedź: ${input}`),
      h('button', { class: 'btn btn-ghost how', onClick: () => hintSheet(p) }, '💡 Jak to policzyć?'));
    fitProblem(card);
    pop(card, 'q-in');
    prompt.textContent = 'To zadanie jeszcze wróci. Naciśnij OK, żeby iść dalej.';
    input = ''; ansBox.className = 'answer'; ansBox.textContent = '→'; drawAnswer();
  }

  // Ten sam błąd drugi raz: podpowiedź krok po kroku i przepisanie wyniku.
  function showCopy() {
    phase = 'copy'; locked = false;
    const hint = buildHint(cur);
    card.className = 'qcard hint'; card.innerHTML = '';
    const steps = h('ol', { class: 'steps' }, ...hint.steps.map((s, i) => h('li', { html: s, style: { animationDelay: (0.15 + i * 0.45) + 's' } })));
    card.append(
      h('div', { class: 'hint-head' }, h('span', { class: 'muted' }, 'Ten przykład sprawia kłopot – zobacz, jak to policzyć'),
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
      state.totals.hints++; sfx.correct(0);
      locked = true; ansBox.classList.add('good');
      setTimeout(nextQuestion, 300);
    } else { sfx.wrong(); pop(ansBox, 'shake'); input = ''; drawAnswer(); }
  }

  function banner(text) {
    const b = h('div', { class: 'banner' }, text);
    root.append(b); setTimeout(() => b.remove(), 1400);
  }

  function finish() {
    unbind(); setLeaveGuard(null);
    if (!total) { save(); go('home'); return; }
    state.train = state.train || {};
    const r = state.train[mode] || (state.train[mode] = { best: 0, plays: 0, answers: 0 });
    const oldBest = r.best;
    r.best = Math.max(r.best, Math.round(eng.peak * 10) / 10);
    r.plays++; r.answers += total;
    addXp(sessionXp);
    const achs = checkAchievements();
    save(); afterSession();
    summary({ mode, correct, total, peak: eng.peak, oldBest, xp: state.xp - xpBefore, lvlBefore, achs, mistakes });
  }

  drawCap();
  nextQuestion();
}

function summary({ mode, correct, total, peak, oldBest, xp, lvlBefore, achs, mistakes }) {
  const isRecord = peak > oldBest && oldBest > 0;
  const xpEl = h('b', {}, '0');
  const uniq = [...new Map(mistakes.map(m => [m.key, m])).values()];
  const root = h('div', { class: 'summary' },
    h('div', { class: 'sum-title' }, isRecord ? 'Nowy rekord!' : 'Dobry trening!'),
    h('div', { class: 'muted' }, `Trenuj · ${MODE_NAME[mode]}`),
    h('div', { class: `score-ring ${isRecord ? 'gold' : ''}` }, h('b', { class: 'go-score' }, fmtStage(peak)), h('small', {}, 'max trudność')),
    h('p', { class: 'next-goal' }, oldBest > 0 ? `Twój rekord: ${fmtStage(Math.max(oldBest, peak))}` : 'To Twój pierwszy rekord – pobij go następnym razem!'),
    h('div', { class: 'tiles' },
      h('div', { class: 'tile' }, h('small', {}, 'Dobre'), h('b', {}, `${correct}/${total}`)),
      h('div', { class: 'tile' }, h('small', {}, 'Celność'), h('b', {}, Math.round(correct / total * 100) + '%')),
      h('div', { class: 'tile gold' }, h('small', {}, 'Zdobyte XP'), h('div', {}, '+', xpEl))),
    uniq.length ? h('div', { class: 'mistakes' }, h('small', {}, 'Do poćwiczenia (kliknij, żeby zobaczyć jak):'),
      h('div', { class: 'chips' }, ...uniq.slice(0, 10).map(m => h('button', { class: 'chip', onClick: () => hintSheet(m) }, `${m.text} = ${m.ans}`)))) : null,
    h('div', { class: 'sum-btns' },
      h('button', { class: 'btn btn-ghost grow', onClick: () => go('home') }, 'Wróć'),
      h('button', { class: 'btn btn-primary grow', onClick: () => openTrain(mode) }, 'Trenuj dalej')));
  setScreen(root, { anim: 'up' });
  sfx.complete();
  setTimeout(() => countUp(xpEl, 0, xp, 900, true), 400);
  if (isRecord) setTimeout(() => { sfx.rank(); confetti({ gold: true, count: 100 }); }, 700);
  setTimeout(() => showRewards({ lvlBefore, achs }), 1500);
}
