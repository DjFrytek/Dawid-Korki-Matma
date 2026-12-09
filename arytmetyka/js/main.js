import { applyTheme } from './rewards.js';
import { unlockAudio } from './sound.js';
import { render } from './nav.js';
import './screens/home.js';
import './screens/stats.js';
import './screens/profile.js';

applyTheme();

// Widok telefonu na komputerze: ?pelny=1 wyłącza ramkę telefonu.
const params = new URLSearchParams(location.search);
if (params.has('pelny')) document.documentElement.classList.add('no-frame');

// Dźwięk wymaga pierwszego dotknięcia (zasady przeglądarek).
window.addEventListener('pointerdown', unlockAudio, { once: true });
window.addEventListener('keydown', unlockAudio, { once: true });

render();

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('./sw.js').catch(() => { });
}
