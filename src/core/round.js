// When a round starts and stops. Pure rules: the screen passes in the line and the time, and gets back what to do.
import { breaths, count, read, when } from './breaths.js';

/** Three rounds, each longer. You're never told how long. voices: how many are counting along with you. */
export const ROUNDS = [
  { least: 8, most: 11, voices: 0 },
  { least: 13, most: 17, voices: 1 },
  { least: 20, most: 25, voices: 2 },
];

export const pickLength = (round, rand) => round.least + Math.floor(rand() * (round.most - round.least + 1));

const FALLEN = 0.2;        // a breath in is over once the line has given back this much of it
const SETTLE = 20;         // seconds of steady line before the first round
const STEADY = 4;          // breaths in a row we're sure of before any round
const LONGEST = 240;       // seconds before a round stops by itself

/** Breaths in that have finished by now. */
export const finished = (list) => list.filter((b) => b.fallen >= FALLEN);

/**
 * One round. Call step() a few times a second with every reading so far.
 * It says 'begin' as you breathe out after settling, and 'stop' as you breathe out after the last breath,
 * so there's never half a breath to argue about.
 */
export class Round {
  constructor({ length, from }) {
    this.length = length;      // breaths before it stops you
    this.from = from;          // seconds: when we started watching
    this.state = 'settling';
    this.beginAt = null;
    this.stopAt = null;
    this.live = 0;             // breaths so far. Never shown to you while you count
    this.tops = [];            // when each of them topped out
    this.heard = null;
  }

  /** line: [seconds, value][]. now: seconds, the newest camera frame. */
  step(line, now) {
    if (this.state === 'done') return null;
    const newest = line.at(-1)?.[0] ?? this.from;
    const list = finished(breaths(line, this.from, newest));
    const last = list.at(-1);

    if (this.state === 'settling') {
      const recent = list.slice(-STEADY);
      this.steady = recent.filter((b) => b.sure).length;
      if (newest - this.from < SETTLE || recent.length < STEADY || this.steady < STEADY) { this.heard = last?.top ?? null; return null; }
      if (last.top === this.heard || last.top <= (this.heard ?? 0) + 0.5) return null;   // wait for a fresh breath out
      this.state = 'counting';
      this.beginAt = now;
      return 'begin';
    }

    this.tops = list.filter((b) => when(b) >= this.beginAt).map((b) => b.top);
    this.live = this.tops.length;
    if (this.live >= this.length || now - this.beginAt > LONGEST) {
      this.state = 'done';
      this.stopAt = now;
      return 'stop';
    }
    return null;
  }

  /** The real number, worked out again once the line has run on a little past the end. */
  result(line) {
    const { breaths: list, nearly } = read(line, this.from, line.at(-1)[0]);
    const counted = count(list, this.beginAt, this.stopAt, nearly);
    // A breath in that was under way at "Begin" or "Stop" could fairly be counted or not.
    for (const edge of [this.beginAt, this.stopAt]) {
      const b = list.find((x) => x.t < edge && x.top > edge);
      if (!b || counted.doubts.some((d) => d.t === when(b))) continue;   // one breath, one doubt
      counted.doubts.push({ t: edge, why: 'edge' });
      if (counted.breaths.includes(b)) counted.low--; else counted.high++;
    }
    counted.void = counted.doubts.length > 1;
    return counted;
  }
}

/** Seconds between two times that SmartSpectra spent saying any of these things. codes: [seconds, name][] in order. */
export function timeIn(codes, names, from, to) {
  let sum = 0;
  codes.forEach(([at, name], i) => {
    if (!names.includes(name)) return;
    const until = codes[i + 1]?.[0] ?? to;
    sum += Math.max(0, Math.min(until, to) - Math.max(at, from));
  });
  return sum;
}

const UNSEEN = ['kChestNotVisible', 'kNoFaceFound', 'kMultipleFacesFound', 'kTooDark'];

/** Why a round can't stand, or null. Moving voids it at once: our own test showed the count can't be trusted then. */
export function broken({ codes, from, to, error, hidden }) {
  if (error) return 'dropped';
  if (hidden) return 'hidden';
  if (timeIn(codes, ['kExcessiveMotion'], from, to) > 0.3) return 'moved';
  if (timeIn(codes, UNSEEN, from, to) > 1) return 'no signal';
  return null;
}
