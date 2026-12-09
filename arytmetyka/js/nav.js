// Prosty router oparty na adresie (#/...), z rejestrem ekranów.
const routes = {};
let current = null;
let leaveGuard = null;

export function register(name, fn) { routes[name] = fn; }

export function go(path, { replace = false } = {}) {
  const hash = '#/' + path;
  if (location.hash === hash) render();
  else if (replace) { history.replaceState(null, '', hash); render(); }
  else location.hash = hash;
}

// Ekran gry: blokuje przypadkowe wyjście przyciskiem "wstecz".
export function setLeaveGuard(fn) { leaveGuard = fn; }

export function render() {
  const path = (location.hash || '#/').slice(2);
  const [name, ...args] = path.split('/');
  if (leaveGuard && name !== 'play') {
    const g = leaveGuard;
    history.pushState(null, '', '#/play');
    g();
    return;
  }
  const fn = routes[name || 'home'] || routes.home;
  if (name === 'play' && current !== 'play-active') { // odświeżenie strony w trakcie gry
    go('home', { replace: true });
    return;
  }
  current = name;
  fn(...args);
}

export function startPlay(fn) {
  current = 'play-active';
  if (location.hash !== '#/play') history.pushState(null, '', '#/play');
  fn();
}

window.addEventListener('hashchange', render);
