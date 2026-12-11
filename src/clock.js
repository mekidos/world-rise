// A clock that can be frozen. The whole game window reads the time through performance.now() and waits with
// setTimeout(); both are replaced here, so "pause" stops every running countdown, flight and effect at once.
// This file must be imported before every other part of the game.
export const realNow = performance.now.bind(performance);      // (not stopped by the pause, same timebase as requestAnimationFrame)
const realClear = window.clearTimeout.bind(window);
export const realTimeout = window.setTimeout.bind(window);      // (a timer that keeps running during the pause: for the moderator)
let paused = false, off = 0, pausedAt = 0, seq = 1e9;
const now = () => (paused ? pausedAt : realNow()) - off;
const timers = new Map();

performance.now = now;
window.setTimeout = (fn, ms = 0, ...args) => { const id = ++seq; timers.set(id, { at: now() + (Number(ms) || 0), fn, args }); return id; };
window.clearTimeout = id => { if (!timers.delete(id)) realClear(id); };
setInterval(() => {      // setInterval itself stays real
  if (paused || !timers.size) return;
  const t = now(), due = [];
  for (const [id, x] of timers) if (x.at <= t) due.push([id, x]);
  due.sort((a, b) => a[1].at - b[1].at);
  for (const [id, x] of due) { if (!timers.delete(id)) continue; try { if (typeof x.fn === 'function') x.fn(...x.args); } catch (e) { console.error(e); } }
}, 6);

export const isPaused = () => paused;
export function setPaused(on) {
  on = !!on;
  if (on === paused) return;
  if (on) { pausedAt = realNow(); paused = true; }
  else { off += realNow() - pausedAt; paused = false; }
  document.documentElement.classList.toggle('paused', on);      // CSS animations stand still as well
}
const st = document.createElement('style');
st.textContent = 'html.paused *, html.paused *::before, html.paused *::after { animation-play-state: paused !important; }';
document.head.appendChild(st);
