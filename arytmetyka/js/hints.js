// Podpowiedzi po błędzie: krok po kroku, z obrazkiem, tak żeby było widać skąd bierze się wynik.

const A = n => `<b class="h1">${n}</b>`;   // pierwsza liczba
const B = n => `<b class="h2">${n}</b>`;   // druga liczba
const R = n => `<b class="hr">${n}</b>`;   // wynik / ważna liczba
const X = n => `<b class="hx">${n}</b>`;   // pomocnicza

// ---------- obrazki ----------
// Ramki dziesiątkowe: lista komórek (klasa CSS), po 10 w ramce (2 rzędy po 5).
function tenFrames(cells) {
  const frames = [];
  const n = Math.max(10, Math.ceil(cells.length / 10) * 10);
  for (let f = 0; f < n; f += 10) {
    let html = '<div class="tf">';
    for (let i = f; i < f + 10; i++) html += `<i class="${cells[i] || 'e'}"></i>`;
    frames.push(html + '</div>');
  }
  return `<div class="tfs">${frames.join('')}</div>`;
}

// Prostokąt kropek: rows × cols, z linią podziału po splitRow i przekreśloną kolumną.
function dotGrid(rows, cols, { split = 0, splitCol = 0, crossCol = -1, cls2 = 'd2' } = {}) {
  let html = `<div class="dg" style="--c:${cols}">`;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const k = c === crossCol ? 'dx' : ((split && r >= split) || (splitCol && c >= splitCol) ? cls2 : 'd1');
      html += `<i class="${k}${split && r === split ? ' st' : ''}${splitCol && c === splitCol ? ' sc' : ''}"></i>`;
    }
  }
  return html + '</div>';
}

// ---------- dodawanie ----------
function hintAdd(a, b, s) {
  if (a <= 10 && b <= 10) {
    if (s <= 10) {
      const steps = [`Masz ${A(a)} i dokładasz ${B(b)}.`];
      if (Math.min(a, b) <= 3) {
        const big = Math.max(a, b), small = Math.min(a, b);
        const seq = Array.from({ length: small }, (_, i) => big + i + 1);
        steps.push(`Zacznij od większej liczby ${A(big)} i policz dalej ${B(small)}: ${seq.join(', ')}.`);
      } else steps.push(`Policz wszystkie kropki razem.`);
      steps.push(`${a} + ${b} = ${R(s)}`);
      return { steps, visual: tenFrames([...Array(a).fill('a'), ...Array(b).fill('b')]) };
    }
    if (a === 10 || b === 10) {
      const o = a === 10 ? b : a;
      return { steps: [`Dziesięć i jeszcze ${B(o)}.`, `1 dziesiątka i ${o} jedności to ${R(10 + o)}.`, `${a} + ${b} = ${R(s)}`], visual: tenFrames([...Array(10).fill('a'), ...Array(o).fill('b')]) };
    }
    // przekraczanie dziesiątki: dopełnij do 10
    const big = Math.max(a, b), small = Math.min(a, b), need = 10 - big, rest = small - need;
    return {
      steps: [
        a < b ? `Zacznij od większej: ${a} + ${b} to to samo co ${A(big)} + ${B(small)}.` : `Zacznij od ${A(big)}.`,
        `Do 10 brakuje ${X(need)}.`,
        `Rozbij ${B(small)} na ${X(need)} i ${B(rest)}.`,
        `${big} + ${need} = ${R(10)}`,
        `10 + ${rest} = ${R(s)}`,
      ],
      visual: tenFrames([...Array(big).fill('a'), ...Array(need).fill('c'), ...Array(rest).fill('b')]),
    };
  }
  // większe liczby: najpierw dziesiątki, potem jedności
  const tb = b - (b % 10), ub = b % 10;
  const steps = [];
  let cur = a;
  if (tb) {
    steps.push(`Rozbij ${B(b)} na ${B(tb)} i ${B(ub)}.`);
    steps.push(`Najpierw dziesiątki: ${a} + ${tb} = ${X(a + tb)}`);
    cur = a + tb;
  }
  if (ub) {
    const toNext = 10 - (cur % 10);
    if (cur % 10 !== 0 && ub > toNext) {
      steps.push(`${tb ? 'Teraz jedności' : 'Dodaj jedności'}: ${cur} + ${ub}. Do ${cur + toNext} brakuje ${X(toNext)}.`);
      steps.push(`${cur} + ${toNext} = ${X(cur + toNext)}, zostało jeszcze ${ub - toNext}.`);
      steps.push(`${cur + toNext} + ${ub - toNext} = ${R(s)}`);
    } else {
      steps.push(`${tb ? 'Teraz jedności' : 'Dodaj jedności'}: ${cur} + ${ub} = ${R(s)}`);
    }
  } else steps.push(`Wynik: ${R(s)}`);
  return { steps, visual: null };
}

// ---------- odejmowanie ----------
function hintSub(c, b, r) {
  if (c <= 20 && b <= 10) {
    if (c <= 10) {
      return {
        steps: [`Masz ${A(c)} kropek.`, `Zabierz ${B(b)} (przekreślone).`, `Zostaje ${R(r)}.`, `Sprawdzenie: ${r} + ${b} = ${c} ✓`],
        visual: tenFrames([...Array(r).fill('a'), ...Array(b).fill('x')]),
      };
    }
    const over = c - 10;
    if (b <= over) {
      return {
        steps: [`${c} to 10 i ${X(over)}.`, `Odejmij od jedności: ${over} − ${b} = ${X(over - b)}.`, `10 i ${over - b} to ${R(r)}.`],
        visual: tenFrames([...Array(10).fill('a'), ...Array(over - b).fill('a'), ...Array(b).fill('x')]),
      };
    }
    const more = b - over;
    return {
      steps: [
        `Odejmuj ${B(b)} w dwóch krokach: najpierw zejdź do 10.`,
        `${c} − ${over} = ${X(10)} (rozbijamy ${b} na ${over} i ${more}).`,
        `Zostało jeszcze do odjęcia ${X(more)}.`,
        `10 − ${more} = ${R(r)}`,
        `Sprawdzenie: ${r} + ${b} = ${c} ✓`,
      ],
      visual: tenFrames([...Array(10 - more).fill('a'), ...Array(more).fill('x'), ...Array(over).fill('x')]),
    };
  }
  // większe liczby: najpierw dziesiątki, potem jedności
  const tb = b - (b % 10), ub = b % 10;
  const steps = [];
  let cur = c;
  if (tb) {
    steps.push(`Rozbij ${B(b)} na ${B(tb)} i ${B(ub)}.`);
    steps.push(`Najpierw dziesiątki: ${c} − ${tb} = ${X(c - tb)}`);
    cur = c - tb;
  }
  if (ub) {
    const down = cur % 10;
    if (ub > down && down !== 0) {
      steps.push(`${tb ? 'Teraz jedności' : 'Odejmij jedności'}: ${cur} − ${ub}. Najpierw zejdź do ${cur - down}: odejmij ${X(down)}.`);
      steps.push(`${cur} − ${down} = ${X(cur - down)}, zostało jeszcze ${ub - down}.`);
      steps.push(`${cur - down} − ${ub - down} = ${R(r)}`);
    } else {
      steps.push(`${tb ? 'Teraz jedności' : 'Odejmij jedności'}: ${cur} − ${ub} = ${R(r)}`);
    }
  } else steps.push(`Wynik: ${R(r)}`);
  steps.push(`Sprawdzenie: ${r} + ${b} = ${c} ✓`);
  return { steps, visual: null };
}

// ---------- mnożenie ----------
function hintMul(a, b, p) {
  if (a <= 10 && b <= 10) {
    const kropki = n => (n === 1 ? 'kropce' : n < 5 ? 'kropki' : 'kropek');
    const intro = `${A(a)} × ${B(b)} to ${A(a)} ${a === 1 ? 'rząd' : a < 5 ? 'rzędy' : 'rzędów'} po ${B(b)} ${kropki(b)}.`;
    const has = k => a === k || b === k;
    const other = k => (a === k ? b : a);
    let steps, visual = dotGrid(a, b);
    if (has(1)) {
      steps = [intro, `Jeden raz ${other(1)} to po prostu ${R(p)}.`];
    } else if (has(10)) {
      const o = other(10);
      steps = [intro, `${o} dziesiątek to ${R(p)}.`, `Przy mnożeniu przez 10 dopisujemy zero: ${o} → ${R(p)}.`];
    } else if (has(2)) {
      const o = other(2);
      steps = [intro, `Razy 2 to podwojenie: ${o} + ${o} = ${R(p)}.`];
    } else if (has(5)) {
      const o = other(5);
      steps = [intro, `Razy 5 to połowa z razy 10.`, `${o} × 10 = ${X(o * 10)}`, `Połowa z ${o * 10} to ${R(p)}.`];
    } else if (has(9)) {
      const o = other(9);
      steps = [`${o} × 9: weź ${o} × 10 i zabierz jedno ${o}.`, `${o} × 10 = ${X(o * 10)}`, `${o * 10} − ${o} = ${R(p)}`];
      visual = dotGrid(o, 10, { crossCol: 9 });
    } else if (has(4)) {
      const o = other(4);
      steps = [intro, `Razy 4 to dwa razy podwojenie.`, `${o} + ${o} = ${X(2 * o)}`, `${2 * o} + ${2 * o} = ${R(p)}`];
    } else if (has(3)) {
      const o = other(3);
      steps = [intro, `Razy 3 to razy 2 i jeszcze raz.`, `${o} + ${o} = ${X(2 * o)}`, `${2 * o} + ${o} = ${R(p)}`];
    } else {
      // 6, 7, 8 × 6, 7, 8: rozbij na 5 rzędów i resztę
      const rows = Math.max(a, b), cols = Math.min(a, b);
      const rest = rows - 5;
      steps = [
        a !== rows ? `Zamień kolejność: ${a} × ${b} = ${A(rows)} × ${B(cols)} (wynik jest ten sam).` : intro,
        `Rozbij ${rows} rzędów na ${X(5)} i ${X(rest)}.`,
        `5 × ${cols} = ${X(5 * cols)}`,
        `${rest} × ${cols} = ${X(rest * cols)}`,
        `${5 * cols} + ${rest * cols} = ${R(p)}`,
      ];
      visual = dotGrid(rows, cols, { split: 5 });
    }
    return { steps, visual };
  }
  // dwucyfrowa × jednocyfrowa: rozbij na dziesiątki i jedności
  const big = Math.max(a, b), small = Math.min(a, b);
  const t = big - (big % 10), u = big % 10;
  const steps = [];
  if (a !== big) steps.push(`Zamień kolejność: ${a} × ${b} = ${big} × ${small}.`);
  steps.push(`Rozbij ${A(big)} na ${X(t)} i ${X(u)}.`);
  steps.push(`${t} × ${small} = ${X(t * small)} (bo ${t / 10} × ${small} = ${(t / 10) * small}, i dopisujemy zero)`);
  if (u) {
    steps.push(`${u} × ${small} = ${X(u * small)}`);
    steps.push(`${t * small} + ${u * small} = ${R(p)}`);
  }
  return { steps, visual: null };
}

// ---------- dzielenie ----------
function hintDiv(c, b, q) {
  if (q <= 10 && b <= 10) {
    const visual = dotGrid(b, q); // każda kolumna to jedna grupa po b
    if (q <= 5) {
      const seq = Array.from({ length: q }, (_, i) => (i + 1) * b);
      return { steps: [`${A(c)} : ${B(b)} – ile razy ${b} mieści się w ${c}?`, `Licz co ${b} (kolumna po kolumnie): ${seq.join(', ')}.`, `To ${R(q)} razy, więc ${c} : ${b} = ${R(q)}.`, `Sprawdzenie: ${q} × ${b} = ${c} ✓`], visual };
    }
    const fiveB = 5 * b, rest = c - fiveB;
    return {
      steps: [
        `${A(c)} : ${B(b)} – ile razy ${b} mieści się w ${c}?`,
        `Zacznij od 5 razy: 5 × ${b} = ${X(fiveB)}.`,
        `Do ${c} brakuje ${X(rest)}. To jeszcze ${X(rest / b)} razy po ${b}.`,
        `5 + ${rest / b} = ${R(q)}`,
        `Sprawdzenie: ${q} × ${b} = ${c} ✓`,
      ],
      visual: dotGrid(b, q, { splitCol: 5 }),
    };
  }
  // większe: rozbij na części łatwe do podzielenia
  const qt = q - (q % 10), qu = q % 10;
  const p1 = qt * b, p2 = qu * b;
  const steps = [`Rozbij ${A(c)} na części, które łatwo podzielić przez ${B(b)}: ${X(p1)}${p2 ? ` i ${X(p2)}` : ''}.`];
  steps.push(`${p1} : ${b} = ${X(qt)} (bo ${qt} × ${b} = ${p1})`);
  if (p2) { steps.push(`${p2} : ${b} = ${X(qu)}`); steps.push(`${qt} + ${qu} = ${R(q)}`); }
  steps.push(`Sprawdzenie: ${q} × ${b} = ${c} ✓`);
  return { steps, visual: null };
}

export function buildHint(p) {
  if (p.op === 'add') return hintAdd(p.a, p.b, p.ans);
  if (p.op === 'sub') return hintSub(p.a, p.b, p.ans);
  if (p.op === 'mul') return hintMul(p.a, p.b, p.ans);
  return hintDiv(p.a, p.b, p.ans);
}
