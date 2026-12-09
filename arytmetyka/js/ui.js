// Pomocnicze elementy interfejsu: tworzenie DOM, klawiatura, okna, efekty.
import { sfx, vibrate } from './sound.js';

export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'style' && typeof v === 'object') {
      for (const [sk, sv] of Object.entries(v)) {
        if (sk.startsWith('--')) el.style.setProperty(sk, sv); else el.style[sk] = sv;
      }
    }
    else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(String(c)));
  return el;
}

export const $app = () => document.getElementById('app');

export function setScreen(el, { anim = 'in' } = {}) {
  const app = $app();
  app.innerHTML = '';
  el.classList.add('screen', `anim-${anim}`);
  app.append(el);
  app.scrollTop = 0;
}

// ---------- klawiatura numeryczna ----------
export function numpad({ onDigit, onDel, onEnter }) {
  const btn = (label, cls, fn) => h('button', { class: `key ${cls || ''}`, type: 'button', onPointerdown: e => { e.preventDefault(); fn(); press(e.currentTarget); } }, label);
  const press = el => { el.classList.remove('pressed'); void el.offsetWidth; el.classList.add('pressed'); };
  const pad = h('div', { class: 'numpad' },
    ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => btn(String(d), '', () => onDigit(d))),
    btn(h('span', { html: '&#9003;' }), 'key-del', onDel),
    btn('0', '', () => onDigit(0)),
    btn('OK', 'key-ok', onEnter),
  );
  return pad;
}

// Obsługa fizycznej klawiatury (komputer). Zwraca funkcję odpinającą.
export function bindKeys({ onDigit, onDel, onEnter, onEsc, onChoice }) {
  const fn = e => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (/^[0-9]$/.test(e.key) && onDigit) { onDigit(+e.key); e.preventDefault(); }
    else if (e.key === 'Backspace' && onDel) { onDel(); e.preventDefault(); }
    else if ((e.key === 'Enter' || e.key === ' ') && onEnter) { onEnter(); e.preventDefault(); }
    else if (e.key === 'Escape' && onEsc) onEsc();
    if (onChoice && /^[1-6]$/.test(e.key)) { onChoice(+e.key - 1); e.preventDefault(); }
  };
  window.addEventListener('keydown', fn);
  return () => window.removeEventListener('keydown', fn);
}

// ---------- okna ----------
export function sheet(content, { onClose, dismissable = true, cls = '' } = {}) {
  const back = h('div', { class: 'sheet-back' });
  const box = h('div', { class: `sheet ${cls}` }, content);
  const wrap = h('div', { class: 'sheet-wrap' }, back, box);
  const close = () => {
    wrap.classList.add('closing');
    setTimeout(() => wrap.remove(), 250);
    onClose && onClose();
  };
  if (dismissable) back.addEventListener('click', close);
  $app().append(wrap);
  return { close, el: box };
}

export function confirmBox(title, text, okLabel = 'Tak', cancelLabel = 'Anuluj') {
  return new Promise(res => {
    let s;
    const done = v => { res(v); s.close(); }; // najpierw odpowiedź, potem zamknięcie (onClose = "nie")
    s = sheet(h('div', { class: 'confirm' },
      h('h3', {}, title), text ? h('p', {}, text) : null,
      h('div', { class: 'row gap' },
        h('button', { class: 'btn btn-ghost grow', onClick: () => done(false) }, cancelLabel),
        h('button', { class: 'btn btn-primary grow', onClick: () => done(true) }, okLabel)),
    ), { onClose: () => res(false) });
  });
}

export function toast(content, { ms = 2600, cls = '' } = {}) {
  let host = document.querySelector('.toasts');
  if (!host) { host = h('div', { class: 'toasts' }); $app().append(host); }
  const t = h('div', { class: `toast ${cls}` }, content);
  host.append(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 400); }, ms);
}

// ---------- efekty ----------
export function floatText(text, x, y, cls = '') {
  const el = h('div', { class: `float-text ${cls}`, style: { left: x + 'px', top: y + 'px' } }, text);
  $app().append(el);
  setTimeout(() => el.remove(), 1000);
}

export function countUp(el, from, to, ms = 900, sound = false) {
  const t0 = performance.now();
  let last = from;
  const step = now => {
    const p = Math.min(1, (now - t0) / ms);
    const v = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3)));
    el.textContent = v;
    if (sound && v !== last && (v - from) % Math.max(1, Math.ceil((to - from) / 12)) === 0) sfx.count();
    last = v;
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

export function confetti({ count = 90, gold = false } = {}) {
  const app = $app();
  const c = h('canvas', { class: 'confetti' });
  app.append(c);
  const r = app.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  c.width = r.width * dpr; c.height = r.height * dpr;
  const g = c.getContext('2d'); g.scale(dpr, dpr);
  const colors = gold ? ['#ffc94a', '#ffb300', '#ffe08a', '#f5a300', '#fff3c4'] : ['#ffc94a', '#5b6cf0', '#2fae60', '#e8457a', '#1ea7e1', '#9a5cf0'];
  const ps = Array.from({ length: count }, () => ({
    x: r.width / 2 + (Math.random() - 0.5) * 60, y: r.height * 0.35,
    vx: (Math.random() - 0.5) * 11, vy: -Math.random() * 11 - 4,
    w: 6 + Math.random() * 6, hh: 8 + Math.random() * 8, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3,
    col: colors[Math.floor(Math.random() * colors.length)],
  }));
  const t0 = performance.now();
  const frame = now => {
    const t = now - t0;
    g.clearRect(0, 0, r.width, r.height);
    for (const p of ps) {
      p.vy += 0.35; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
      g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.globalAlpha = Math.max(0, 1 - t / 2200);
      g.fillStyle = p.col; g.fillRect(-p.w / 2, -p.hh / 2, p.w, p.hh * Math.abs(Math.cos(p.rot * 2)));
      g.restore();
    }
    if (t < 2200) requestAnimationFrame(frame); else c.remove();
  };
  requestAnimationFrame(frame);
}

// Dopasuj wielkość zadania do szerokości (z miejscem na wynik), żeby się zmniejszało, a nie łamało.
export function fitProblem(card, ans) {
  for (const el of card.querySelectorAll('.problem')) {
    const q = el.querySelector('.q');
    const keep = q ? q.textContent : null;
    if (q && ans != null && keep === '?') q.textContent = ans;
    el.style.fontSize = '';
    const max = (card.clientWidth || card.parentElement?.clientWidth || 320) - 28;
    let size = parseFloat(getComputedStyle(el).fontSize);
    while (el.scrollWidth > max && size > 18) { size -= 2; el.style.fontSize = size + 'px'; }
    if (q) q.textContent = keep;
  }
}
window.addEventListener('resize', () => document.querySelectorAll('.qcard').forEach(c => fitProblem(c)));

export function pop(el, cls = 'pop') {
  el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
}

export function starIcon(filled, cls = '') {
  const d = 'M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9z';
  return h('span', { class: `star ${filled ? 'on' : ''} ${cls}`, html: `<svg viewBox="0 0 24 24"><path class="s-base" d="${d}"/><path class="s-shine" d="${d}"/></svg>` });
}

export function fmtSec(ds) { return ds == null ? '–' : (ds / 10).toFixed(1).replace('.', ',') + ' s'; }
export function pct(x) { return x == null ? '–' : Math.round(x * 100) + '%'; }
export { sfx, vibrate };
