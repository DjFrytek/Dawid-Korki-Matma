// Dźwięki syntezowane w przeglądarce (Web Audio) – bez plików.
import { state } from './state.js';

let ctx = null, master = null, echo = null;

function ac() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ctx = new C();
    master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.destination);
    // delikatne echo dla "błysku"
    const d = ctx.createDelay(); d.delayTime.value = 0.11;
    const fb = ctx.createGain(); fb.gain.value = 0.22;
    const wet = ctx.createGain(); wet.gain.value = 0.25;
    d.connect(fb); fb.connect(d); d.connect(wet); wet.connect(master);
    echo = d;
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function unlockAudio() { if (state.settings.sound) ac(); }

function tone(freq, { t = 0, dur = 0.15, type = 'sine', vol = 0.3, glide = null, wet = true, attack = 0.005 } = {}) {
  if (!state.settings.sound) return;
  const c = ac(); if (!c) return;
  const now = c.currentTime + t;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, now);
  if (glide) o.frequency.exponentialRampToValueAtTime(glide, now + dur);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(vol, now + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  o.connect(g); g.connect(master); if (wet) g.connect(echo);
  o.start(now); o.stop(now + dur + 0.05);
}

// Skala pentatoniczna – kolejne dobre odpowiedzi brzmią coraz wyżej.
const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760, 2093];

export const sfx = {
  tap() { tone(900, { dur: 0.04, type: 'triangle', vol: 0.08, wet: false }); },
  del() { tone(500, { dur: 0.05, type: 'triangle', vol: 0.07, wet: false }); },
  correct(combo = 0) {
    const i = Math.min(SCALE.length - 2, Math.floor(combo / 2));
    tone(SCALE[i], { dur: 0.14, type: 'triangle', vol: 0.25 });
    tone(SCALE[i] * 1.5, { t: 0.07, dur: 0.22, type: 'sine', vol: 0.22 });
  },
  wrong() {
    tone(240, { dur: 0.22, type: 'triangle', vol: 0.22, glide: 150, wet: false });
    tone(180, { t: 0.08, dur: 0.25, type: 'sine', vol: 0.15, glide: 120, wet: false });
  },
  star(i = 0) {
    const base = [1046.5, 1318.51, 1567.98][i] || 1567.98;
    tone(base, { dur: 0.3, type: 'sine', vol: 0.25 });
    tone(base * 2, { t: 0.05, dur: 0.35, type: 'sine', vol: 0.08 });
    tone(base * 1.5, { t: 0.1, dur: 0.4, type: 'triangle', vol: 0.12 });
  },
  levelUp() {
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => tone(f, { t: i * 0.09, dur: 0.35, type: 'triangle', vol: 0.22 }));
    tone(2093, { t: 0.5, dur: 0.6, type: 'sine', vol: 0.12 });
  },
  achievement() {
    [783.99, 1046.5, 1567.98].forEach((f, i) => tone(f, { t: i * 0.07, dur: 0.4, type: 'sine', vol: 0.2 }));
  },
  complete() {
    [659.25, 783.99, 1046.5].forEach((f, i) => tone(f, { t: i * 0.12, dur: 0.3, type: 'triangle', vol: 0.22 }));
  },
  tick() { tone(1400, { dur: 0.03, type: 'square', vol: 0.04, wet: false }); },
  over() { [523.25, 440, 349.23].forEach((f, i) => tone(f, { t: i * 0.15, dur: 0.3, type: 'triangle', vol: 0.18 })); },
  count() { tone(1800 + Math.random() * 200, { dur: 0.03, type: 'sine', vol: 0.06, wet: false }); },
  whoosh() { tone(300, { dur: 0.18, type: 'sine', vol: 0.06, glide: 900, wet: false }); },
  rank() {
    [523.25, 783.99, 1046.5, 1567.98, 2093].forEach((f, i) => tone(f, { t: i * 0.08, dur: 0.5, type: 'sine', vol: 0.18 }));
  },
};

export function vibrate(pattern) {
  if (state.settings.vibrate && navigator.vibrate) try { navigator.vibrate(pattern); } catch { }
}
