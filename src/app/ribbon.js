// Breathing, drawn as a band of upright lines that rises and falls across the whole window.
// Each line keeps its length and only moves, so the screen gives off the same light all the time. In a dim room it's what lights your chest.
import { INK } from './figures.js';

const GAP = 9;       // pixels between lines
const LAG = 0.42;    // seconds the edges follow the middle by

/**
 * height(t): how high the breath is at a time, from 0 to 1. now(): the time to draw.
 * centre: where the band is widest, from 0 (left) to 1. still: draw once and stop. perSecond: the most times to draw in a second.
 */
export function ribbon(canvas, { height, now, colour = INK, centre = 0.5, still = false, perSecond = 60 }) {
  const g = canvas.getContext('2d');
  let w = 0, h = 0, on = true, last = 0;
  const fit = () => {
    const sharp = Math.min(2, devicePixelRatio || 1);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = Math.round(w * sharp);
    canvas.height = Math.round(h * sharp);
    g.setTransform(sharp, 0, 0, sharp, 0, 0);
  };
  const paint = () => {
    const t = now(), gap = w < 600 ? 7 : GAP, reach = w * Math.max(centre, 1 - centre), count = Math.ceil(reach / gap) + 1;
    g.clearRect(0, 0, w, h);
    g.strokeStyle = colour;
    for (let i = -count; i <= count; i++) {
      const away = Math.abs(i) / count, body = Math.exp(-((away * 1.55) ** 2));
      const long = h * (0.2 + 0.24 * body), travel = h * (0.14 + 0.3 * body);
      const middle = h * 0.5 + travel * (0.5 - height(t - LAG * away * away * 1.5)) * 1.25;
      const x = w * centre + i * gap;
      if (x < -4 || x > w + 4) continue;
      g.lineWidth = 1.1 + 2.9 * body;
      g.beginPath();
      g.moveTo(x, middle - long / 2);
      g.lineTo(x, middle + long / 2);
      g.stroke();
    }
  };
  const watch = new ResizeObserver(() => { fit(); paint(); });
  watch.observe(canvas);
  fit();
  const next = (time) => {
    if (!on) return;
    if (time - last >= 1000 / perSecond - 4) { last = time; paint(); }
    if (!still) requestAnimationFrame(next);
  };
  requestAnimationFrame(next);
  return () => { on = false; watch.disconnect(); };
}

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
