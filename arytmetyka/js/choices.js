// 6 odpowiedzi do wyboru – dobrane tak, żeby nie dało się zgadnąć po jednej cyfrze.
// Część złych odpowiedzi ma tę samą cyfrę jedności, część te same dziesiątki,
// część to typowe pomyłki. Poprawna odpowiedź trafia na losowe miejsce w kolejności.

const units = n => n % 10;
const tens = n => Math.floor(n / 10);

function typicalErrors(p) {
  const out = [];
  const { op, a, b, ans } = p;
  if (op === 'mul') {
    out.push((a + 1) * b, (a - 1) * b, a * (b + 1), a * (b - 1));
    if (a > 10 || b > 10) { // pomyłka przy przeniesieniu
      out.push(ans + 10, ans - 10, ans + 20);
    }
  } else if (op === 'div') {
    out.push(ans + 1, ans - 1, ans + 2, ans - 2);
    if (ans < 10) out.push(b);
  } else if (op === 'add') {
    out.push(ans + 1, ans - 1, ans + 10, ans - 10); // zgubione/dodane przeniesienie
  } else {
    out.push(ans + 1, ans - 1, ans + 10, ans - 10);
    if (a >= 10) { // odjęcie mniejszej cyfry od większej zamiast pożyczki
      const wrong = Math.abs(units(a) - units(b)) + 10 * (tens(a) - tens(b));
      out.push(wrong);
    }
  }
  return out;
}

function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

export function makeChoices(p, count = 6) {
  const ans = p.ans;
  const wrongNeeded = count - 1;
  const ok = n => Number.isInteger(n) && n >= 0 && n !== ans;

  // Małe wyniki (< 10): po prostu liczby w pobliżu.
  if (ans < 10) {
    const near = [];
    for (let d = -6; d <= 9; d++) if (ok(ans + d)) near.push(ans + d);
    const pool = shuffle([...new Set([...typicalErrors(p).filter(ok).filter(n => n <= 20), ...near])]);
    const rank = Math.floor(Math.random() * count);
    return arrangeByRank(ans, pool, rank, wrongNeeded);
  }

  const sameUnits = [], sameTens = [];
  const plausible = n => ans < 20 || (n >= ans * 0.5 && n >= 10 && n <= ans * 1.6 + 10);
  for (const k of [-30, -20, -10, 10, 20, 30]) if (ok(ans + k) && plausible(ans + k)) sameUnits.push(ans + k);
  for (let k = -4; k <= 4; k++) {
    const n = ans + k;
    if (ok(n) && tens(n) === tens(ans)) sameTens.push(n);
  }
  const errs = typicalErrors(p).filter(ok).filter(plausible);
  const near = [];
  for (let k = 1; k <= 15; k++) { if (ok(ans - k) && plausible(ans - k)) near.push(ans - k); near.push(ans + k); }

  // Próbujemy wiele losowych zestawów, bierzemy pierwszy spełniający zasady.
  const rank = Math.floor(Math.random() * count);
  let best = null, bestScore = -1;
  for (let attempt = 0; attempt < 80; attempt++) {
    const nU = 1 + Math.floor(Math.random() * 3);   // 1–3 z tą samą jednością
    const nT = 1 + Math.floor(Math.random() * 2);   // 1–2 z tymi samymi dziesiątkami
    const set = new Set();
    shuffle([...sameUnits]).slice(0, nU).forEach(n => set.add(n));
    shuffle([...sameTens]).slice(0, nT).forEach(n => set.add(n));
    // dopełnij, celując w wylosowane miejsce poprawnej odpowiedzi
    const cands = [...shuffle([...errs, ...sameUnits, ...sameTens]), ...shuffle([...near])].filter(n => !set.has(n));
    while (set.size < wrongNeeded && cands.length) {
      const belowNow = [...set].filter(n => n < ans).length;
      const wantBelow = rank - belowNow > 0;
      let i = cands.findIndex(n => (n < ans) === wantBelow);
      if (i < 0 || (belowNow > rank)) i = cands.findIndex(n => n > ans);
      if (i < 0) i = 0;
      set.add(cands.splice(i, 1)[0]);
    }
    const w = [...set].slice(0, wrongNeeded);

    const cU = w.filter(n => units(n) === units(ans)).length;
    const cT = w.filter(n => tens(n) === tens(ans)).length;
    const below = w.filter(n => n < ans).length;
    let score = 0;
    if (cU >= 2) score += 2; else if (cU >= 1) score += 1;
    if (cT >= 1 || sameTens.length === 0) score += 2;
    if (below === rank) score += 3; else score -= Math.abs(below - rank) * 0.5;
    if (score > bestScore) { bestScore = score; best = w; }
    if (score >= 7) break;
  }
  return [...best, ans].sort((x, y) => x - y);
}

function arrangeByRank(ans, pool, rank, need) {
  const below = pool.filter(n => n < ans), above = pool.filter(n => n > ans);
  let nb = Math.min(rank, below.length);
  let na = need - nb;
  if (na > above.length) { na = above.length; nb = Math.min(below.length, need - na); }
  // weź najbliższe po obu stronach, żeby wszystkie były wiarygodne
  below.sort((x, y) => y - x); above.sort((x, y) => x - y);
  const w = [...below.slice(0, nb + 1).sort(() => Math.random() - .5).slice(0, nb), ...above.slice(0, na + 1).sort(() => Math.random() - .5).slice(0, na)];
  return [...w, ans].sort((x, y) => x - y);
}
