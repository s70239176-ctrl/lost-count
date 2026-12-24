// Follows live breathing smoothly, though readings arrive in bursts about five times a second.
// It never draws past the newest reading, and it eases each correction in instead of jumping to it.
import { heights } from './strip.js';

const LOOK = 20;        // seconds of breathing it keeps, which also set the highest and lowest points
const EASE = 0.22;      // seconds a correction takes to fade
const CATCH_UP = 0.024; // how much of the delay it wins back each second

/** clock(): the time now, in seconds, on the readings' own clock. look: how far back you can ask for. */
export function follow(clock, look = LOOK) {
  let shape = null, reached = 0, late = 0.35, seen = 0, off = 0, since = 0;
  const now = () => {
    const at = clock();
    if (!shape) return at - late;   // nothing to be late for yet
    late = Math.max(at - reached, late - CATCH_UP * Math.max(0, at - seen));
    seen = at;
    return at - late;
  };
  const height = (t) => (shape ? Math.max(0, Math.min(1, shape(t) + off * Math.exp(-(clock() - since) / EASE))) : 0.5);
  return {
    now,
    height,
    /** Call it with every reading so far, whenever new ones may have come in. */
    take(line) {
      const newest = line.at(-1)?.[0] ?? 0;
      if (newest <= reached && shape) return;
      const recent = line.filter(([t]) => t > newest - look);
      if (recent.length <= 20) return;
      const t = shape ? now() : newest, before = height(t);
      if (!shape) seen = clock();
      reached = newest;
      shape = heights(line, recent[0][0], newest);
      since = clock();
      off = before - shape(t);
    },
  };
}
