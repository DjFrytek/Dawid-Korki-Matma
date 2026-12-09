// Okna nagród: awans na wyższy poziom, nowe osiągnięcia.
import { h, sheet, toast, confetti, sfx } from '../ui.js';
import { levelInfo, titleFor, THEMES, AVATARS } from '../rewards.js';

export function showRewards({ lvlBefore, achs = [] }) {
  achs.forEach((a, i) => setTimeout(() => {
    sfx.achievement();
    toast(h('div', { class: 'ach-toast' }, h('span', { class: 'ach-ic' }, a.icon),
      h('div', {}, h('small', {}, 'Nowa odznaka!'), h('b', {}, a.name), h('small', { class: 'muted' }, `+${a.xp} XP`))), { ms: 3200, cls: 'gold' });
  }, i * 900));

  const now = levelInfo().level;
  if (now > lvlBefore) {
    setTimeout(() => {
      sfx.levelUp(); confetti({ count: 120, gold: true });
      const themes = THEMES.filter(t => t.lvl > lvlBefore && t.lvl <= now);
      const avatars = AVATARS.filter(([, l]) => l > lvlBefore && l <= now).map(([a]) => a);
      let s;
      s = sheet(h('div', { class: 'levelup' },
        h('div', { class: 'lu-badge' }, h('span', {}, now)),
        h('h2', {}, 'Nowy poziom!'),
        h('p', { class: 'muted' }, `Jesteś teraz: `, h('b', {}, titleFor(now))),
        (themes.length || avatars.length) ? h('div', { class: 'unlocks' },
          h('small', {}, 'Odblokowano:'),
          h('div', { class: 'chips' },
            ...avatars.map(a => h('span', { class: 'chip big' }, a)),
            ...themes.map(t => h('span', { class: 'chip', style: { background: t.c, color: '#fff' } }, `Motyw ${t.name}`)))) : null,
        h('button', { class: 'btn btn-gold big', onClick: () => s.close() }, 'Super!'),
      ), { cls: 'center' });
    }, achs.length * 900 + 200);
  }
}
