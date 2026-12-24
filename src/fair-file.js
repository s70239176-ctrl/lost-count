// Keeps the fair test between sittings: which rounds are left, in an order drawn once by chance, and how each one went.
// It holds totals only. No pictures, no breathing line.
import { randomInt } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { draw, outcome } from './core/fair.js';
import { verdict } from './core/verdict.js';

const byChance = () => randomInt(2 ** 32) / 2 ** 32;

export function fairTest(file, rand = byChance) {
  const test = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { began: new Date().toISOString(), left: draw(rand), rounds: [] };
  const save = () => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(test, null, 1)); };
  if (!test.rounds.length) save();   // so the order is drawn once, even if the first sitting ends before a round does
  const stood = () => test.rounds.filter((r) => !r.void);
  const state = () => ({ next: test.left[0] ?? null, done: stood().length, of: stood().length + test.left.length, result: test.left.length ? null : outcome(stood()) });
  return {
    state,
    /** A round that can't stand is played again at the end, with the same length and the same voice or quiet. */
    add({ said, counted, broke = null, seconds }) {
      const round = test.left.shift();
      if (!round) return state();
      const { kind, by } = verdict(said, counted, broke), gone = kind === 'void';
      test.rounds.push({ ...round, said, camera: counted.n, low: counted.low, high: counted.high, out: gone ? null : by, void: gone, why: gone ? broke ?? 'doubts' : null, seconds });
      if (gone) test.left.push(round);
      save();
      return state();
    },
  };
}
