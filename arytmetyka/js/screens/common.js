import { h, starIcon } from '../ui.js';
import { state } from '../state.js';
import { levelInfo, starsTotal } from '../rewards.js';
import { go } from '../nav.js';
import { sfx } from '../sound.js';

export function topbar() {
  const li = levelInfo();
  return h('header', { class: 'topbar' },
    h('button', { class: 'tb-avatar', onClick: () => go('profile') }, h('span', { class: 'av' }, state.profile.avatar)),
    h('div', { class: 'tb-level', onClick: () => go('profile') },
      h('div', { class: 'tb-lvl-row' }, h('b', {}, `Poziom ${li.level}`), h('span', { class: 'muted' }, `${li.into}/${li.need} XP`)),
      h('div', { class: 'bar' }, h('i', { style: { width: Math.round(li.pct * 100) + '%' } }))),
    h('div', { class: 'tb-stars', title: 'Gwiazdki' }, starIcon(true, 'sm'), h('b', {}, starsTotal())),
  );
}

const TABS = [
  ['home', 'Start', '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'],
  ['stats', 'Postępy', '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'],
  ['ach', 'Odznaki', '<circle cx="12" cy="9" r="6"/><path d="M8.5 14L7 22l5-3 5 3-1.5-8"/>'],
  ['profile', 'Profil', '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-7 8-7s8 3 8 7"/>'],
];

export function bottomNav(active) {
  return h('nav', { class: 'bottomnav' }, ...TABS.map(([id, label, svg]) =>
    h('button', { class: `nav-btn ${active === id ? 'active' : ''}`, onClick: () => { if (active !== id) { sfx.tap(); go(id); } } },
      h('span', { class: 'nav-ic', html: `<svg viewBox="0 0 24 24">${svg}</svg>` }), h('span', {}, label))));
}

export function page(active, ...content) {
  return h('div', { class: 'page' }, topbar(), h('main', { class: 'content' }, ...content), bottomNav(active));
}
