// The recount: the strip prints itself from the start, the camera's number climbs, and it waits a moment where you stopped.
import { calm } from './ribbon.js';

const LONG = 4200;   // milliseconds for the whole strip
const WAIT = 1100;   // the pause at your number, if there's more to come

/**
 * printed: from strip(). tops: when each breath topped out. count(n): called as the number climbs.
 * Resolves at the end. Press anything to skip.
 */
export function recount(printed, { from, to, tops, count }) {
  const rows = [...printed.querySelectorAll('svg')];
  const stop = printed.lostFrom > from && printed.lostFrom < to ? printed.lostFrom : null;
  let shown = -1;
  const reveal = (t) => {
    for (const row of rows) {
      const { a, b } = row.dataset, part = Math.min(1, Math.max(0, (t - a) / (b - a)));
      row.style.clipPath = part === 1 ? '' : `inset(0 ${(100 - part * 100).toFixed(2)}% 0 0)`;
    }
    const n = tops.filter((top) => top <= t).length;
    if (n !== shown) { shown = n; count(n); }
  };
  if (calm()) { reveal(to); return Promise.resolve(); }
  reveal(from);
  return new Promise((done) => {
    let began = null, over = false;
    const end = () => { if (over) return; over = true; removeEventListener('keydown', end); removeEventListener('pointerdown', end); reveal(to); done(); };
    const step = (now) => {
      if (over) return;
      began ??= now;
      let t = from + ((now - began) / LONG) * (to - from);
      if (stop && t > stop) t = Math.max(stop, t - (WAIT / LONG) * (to - from));
      if (t >= to) return end();
      reveal(t);
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    setTimeout(() => { if (!over) { addEventListener('keydown', end); addEventListener('pointerdown', end); } }, 400);
  });
}
