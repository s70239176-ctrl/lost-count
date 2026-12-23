// Prints the results, worked out from results.json, and recounts the one published round from its breathing line.
//   npm run evidence
import fs from 'node:fs';
import { count, read } from '../src/core/breaths.js';
import { verdict } from '../src/core/verdict.js';

const load = (file) => JSON.parse(fs.readFileSync(new URL(file, import.meta.url), 'utf8'));

/** One line for the results table. */
export function sum({ name, rounds }) {
  const stood = rounds.filter((r) => !r.void), off = stood.map((r) => Math.abs(r.camera - r.clicks));
  return { name, rounds: rounds.length, refused: rounds.length - stood.length, stood: stood.length, withinOne: off.filter((d) => d <= 1).length, exact: off.filter((d) => d === 0).length };
}

/** Finds the breaths in the published round again, from its line alone. */
export function recount() {
  const round = load('../web/round.json');
  const { breaths, nearly } = read(round.line, round.line[0][0], round.line.at(-1)[0]);
  return { said: round.said, live: round.breaths.length, counted: count(breaths, round.begin, round.stop, nearly) };
}

export const results = () => load('results.json').sets;

if (process.argv[1]?.endsWith('report.js')) {
  console.log('\nThe camera against one mouse click on every breath in, 23 December 2026\n');
  for (const set of results()) {
    console.log(set.name);
    set.rounds.forEach((r, i) => console.log(`  round ${i + 1}   clicks ${String(r.clicks).padStart(2)}   camera ${String(r.camera).padStart(2)}${r.high ? ` (${r.low} to ${r.high})` : ''}${r.void ? '   refused' : ''}${r.said === undefined ? '' : `   player said ${r.said}`}`));
    const s = sum(set);
    console.log(`  ${s.stood} of ${s.rounds} rounds stood. Within one: ${s.withinOne} of ${s.stood}. Exact: ${s.exact} of ${s.stood}.\n`);
  }
  const { said, live, counted } = recount();
  const result = verdict(said, { ...counted, low: live, high: live, n: live, void: false });
  console.log(`Live round 6, recounted from web/round.json\n  breaths found now: ${counted.n}   counted live: ${live}\n  ${result.title} ${result.note}\n`);
  if (counted.doubts.length) console.log(`  This recount is less sure of ${counted.doubts.length} breath, because the published line starts at the tone.\n  Live, the app also had the breathing from before it.\n`);
}
