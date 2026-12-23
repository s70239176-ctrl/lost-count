// Finds breaths in SmartSpectra's chest line.
// Plain arithmetic: no camera, no SDK, no screen, so the app, the web page and the evidence script all share it.

/** Readings are put on an even clock of this many a second. */
export const HZ = 20;

export const DEFAULTS = {
  fast: 0.25,    // seconds of smoothing that removes jitter
  slow: 3,       // seconds of smoothing that finds the drift to subtract
  enough: 0.4,   // a rise smaller than this share of a usual breath is a ripple
  certain: 0.6,  // a rise smaller than this share is a breath we're unsure of
  huge: 2,       // a rise bigger than this many usual breaths is probably you moving
  half: 0.5,     // two rises are one breath unless the line falls this far in between
  apart: 1.3,    // seconds: breaths can't start closer together than this
  gap: 0.7,      // seconds without a reading before we call it blind
  window: 40,    // seconds of neighbours that decide what a usual breath is
  pause: 1.8,    // a pause this many times the usual could hide a breath
  nearly: 0.75,  // a wobble that came this close to counting could be a breath we left out
};

const middle = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length ? sorted[sorted.length >> 1] : 0;
};

/** A value 35 in 100 are smaller than: the usual size when some of it is movement. */
const calm = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length ? sorted[Math.floor(sorted.length * 0.35)] : 0;
};

function smooth(line, seconds) {
  const s = seconds * HZ;
  const reach = Math.ceil(3 * s);
  const weights = Array.from({ length: 2 * reach + 1 }, (_, i) => Math.exp(-((i - reach) ** 2) / (2 * s * s)));
  return line.map((_, i) => {
    let sum = 0, weight = 0;
    for (let k = Math.max(-reach, -i); k <= reach && i + k < line.length; k++) {
      sum += line[i + k] * weights[k + reach];
      weight += weights[k + reach];
    }
    return sum / weight;
  });
}

/** Puts [seconds, value] readings on an even clock, and marks where there were none. */
export function even(chest, from, to, gap) {
  const n = Math.max(0, Math.floor((to - from) * HZ));
  const line = new Array(n).fill(0);
  const blind = new Array(n).fill(true);
  let j = 0;
  for (let i = 0; i < n; i++) {
    const t = from + i / HZ;
    while (j < chest.length - 2 && chest[j + 1][0] < t) j++;
    const a = chest[j], b = chest[j + 1];
    if (!a || !b) continue;
    const f = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0] || 1)));
    line[i] = a[1] + (b[1] - a[1]) * f;
    blind[i] = t < a[0] - gap || t > b[0] + gap || (t >= a[0] && t <= b[0] && b[0] - a[0] > gap);
  }
  return { line, blind };
}

/** Every rise in the line, bottom to top. */
function findRises(x) {
  const turns = [];
  for (let i = 1; i < x.length - 1; i++) {
    if (x[i] <= x[i - 1] && x[i] < x[i + 1]) turns.push({ i, low: true });
    else if (x[i] >= x[i - 1] && x[i] > x[i + 1]) turns.push({ i, low: false });
  }
  if (turns.length && !turns[0].low) turns.unshift({ i: 0, low: true });
  if (turns.length && turns.at(-1).low) turns.push({ i: x.length - 1, low: false });
  const rises = [];
  for (let k = 0; k + 1 < turns.length; k += 2) {
    const a = turns[k].i, b = turns[k + 1].i;
    rises.push({ a, b, size: x[b] - x[a] });
  }
  return rises;
}

/** How big a usual breath is around any moment: the swing of the line in five seconds, taking a calm value nearby. */
function usualBreath(x, blind, window) {
  const step = HZ, span = 5 * HZ;
  const swings = [];
  for (let k = 0; k + span <= x.length; k += step) {
    let low = Infinity, high = -Infinity, dark = 0;
    for (let q = k; q < k + span; q++) {
      if (x[q] < low) low = x[q];
      if (x[q] > high) high = x[q];
      if (blind[q]) dark++;
    }
    if (dark < span / 2) swings.push([k + span / 2, high - low]);
  }
  const all = swings.map((s) => s[1]);
  const session = calm(all);
  const known = new Map();
  return (i) => {
    const k = Math.round(i / step);
    if (!known.has(k)) {
      const near = swings.filter(([c]) => Math.abs(c - i) / HZ <= window / 2 + 2.5).map((s) => s[1]);
      known.set(k, 0.9 * Math.min(calm(near.length ? near : all), 1.8 * session));
    }
    return known.get(k);
  };
}

/** Takes away the smallest wobble, again and again, until only breaths are left. left: what was taken, and how close it came to staying. */
function dropWobbles(rises, x, usualAt, o) {
  const left = [];
  for (;;) {
    let pick = null, least = 1;
    for (let k = 0; k < rises.length; k++) {
      const p = rises[k], q = rises[k + 1], usual = usualAt(p.a) || 1;
      const share = p.size / (o.enough * usual);
      if (share < least) { least = share; pick = { k, drop: true }; }
      if (!q) continue;
      const fall = x[p.b] - x[q.a];
      const dip = fall / (o.half * Math.min(usual, Math.max(p.size, q.size)));
      const close = (q.a - p.a) / HZ < o.apart ? 0.99 * Math.min(1, fall / usual) : Infinity;
      if (Math.min(dip, close) < least) { least = Math.min(dip, close); pick = { k, drop: false }; }
    }
    if (!pick) return { rises, left };
    const p = rises[pick.k], q = rises[pick.k + 1];
    const smaller = pick.drop || p.size < q.size ? p : q;
    left.push({ i: (smaller.a + smaller.b) / 2, close: least });
    if (pick.drop) { rises.splice(pick.k, 1); continue; }
    const b = x[p.b] >= x[q.b] ? p.b : q.b;
    const a = x[q.a] < x[p.a] && q.a < b ? q.a : p.a;
    rises.splice(pick.k, 2, { a, b, size: x[b] - x[a] });
  }
}

/**
 * Every breath in between two times, and the near misses: wobbles that almost counted.
 * t: when the line begins to climb. top: when it stops. fallen: how much of the climb has been given back since, 0 to 1.
 */
export function read(chest, from, to, options = {}) {
  const o = { ...DEFAULTS, ...options };
  const { line, blind } = even(chest, from, to, o.gap);
  const drift = smooth(line, o.slow);
  const x = smooth(line, o.fast).map((v, i) => v - drift[i]);
  const usualAt = usualBreath(x, blind, o.window);
  const { rises, left } = dropWobbles(findRises(x), x, usualAt, o);

  const found = rises.map((r, k) => {
    const usual = usualAt(r.a);
    const share = usual ? r.size / usual : 0;
    const dark = blind.slice(r.a, r.b + 1).some(Boolean);
    let go = r.b;   // the start is where the climb begins, not the bottom of a flat pause
    while (go > r.a && x[go] > x[r.a] + 0.15 * r.size) go--;
    let low = x[r.b];
    for (let i = r.b; i <= (rises[k + 1]?.a ?? x.length - 1); i++) if (x[i] < low) low = x[i];
    return {
      t: from + go / HZ, top: from + r.b / HZ, size: r.size, share, blind: dark, moved: share > o.huge,
      sure: share >= o.certain && share <= o.huge && !dark,
      fallen: r.size ? Math.min(1, (x[r.b] - low) / r.size) : 0,
    };
  });
  return { breaths: found, nearly: left.filter((w) => w.close >= o.nearly).map((w) => ({ t: from + w.i / HZ, close: w.close })) };
}

export const breaths = (chest, from, to, options) => read(chest, from, to, options).breaths;

/** The moment we say a breath happened: halfway up its climb. */
export const when = (breath) => (breath.t + breath.top) / 2;

/**
 * The count for one round, with every reason to doubt it.
 * One doubt gives a range. Two void the round, because then we'd be guessing.
 * nearly: the near misses from read(). Each could be a breath we left out.
 */
export function count(list, from, to, nearly = [], options = {}) {
  const o = { ...DEFAULTS, ...options };
  const inside = list.filter((b) => when(b) >= from && when(b) < to);
  const gaps = inside.slice(1).map((b, i) => when(b) - when(inside[i]));
  const usual = middle(gaps);
  const doubts = [];
  const pause = (a, b) => { if (gaps.length > 3 && b - a > o.pause * usual) doubts.push({ t: (a + b) / 2, why: 'pause' }); };

  inside.forEach((b, i) => {
    if (b.blind) doubts.push({ t: when(b), why: 'no signal' });
    else if (b.moved) doubts.push({ t: when(b), why: 'big swing' });
    else if (!b.sure) doubts.push({ t: when(b), why: 'small' });
    if (i) pause(when(inside[i - 1]), when(b));
  });
  if (inside.length) { pause(from, when(inside[0])); pause(when(inside.at(-1)), to); }   // a pause at either end can hide one too

  for (const w of nearly) if (w.t >= from && w.t < to) doubts.push({ t: w.t, why: 'nearly' });

  const fewer = doubts.filter((d) => d.why === 'small' || d.why === 'no signal').length;
  const more = doubts.filter((d) => d.why !== 'small').length;
  return { n: inside.length, low: inside.length - fewer, high: inside.length + more, breaths: inside, doubts, void: doubts.length > 1 };
}
