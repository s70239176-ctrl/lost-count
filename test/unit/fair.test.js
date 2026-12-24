import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { LENGTHS, chance, draw, outcome } from '../../src/core/fair.js';
import { rng } from '../../src/core/voice.js';
import { fairTest } from '../../src/fair-file.js';

test('every length is played once quiet and once with the voice, in an order drawn by chance', () => {
  const orders = new Set();
  let firstIsVoice = 0;
  for (let seed = 1; seed <= 400; seed++) {
    const all = draw(rng(seed * 104729));
    for (const voice of [true, false]) assert.deepEqual(all.filter((r) => r.voice === voice).map((r) => r.length).sort(), LENGTHS);
    orders.add(all.map((r) => (r.voice ? 'v' : 'q') + r.length).join(' '));
    if (all[0].voice) firstIsVoice++;
  }
  assert.equal(orders.size, 400);
  assert.ok(Math.abs(firstIsVoice / 400 - 0.5) < 0.08);
});

test('the chance is worked out by trying every way of dealing the rounds', () => {
  assert.equal(chance([0, 0], [1, 1]), 2 / 6);          // two of the six ways put both misses on one side
  assert.equal(chance([0, 0, 0], [1, 1, 1]), 2 / 20);
  assert.equal(chance([1, 1], [1, 1]), 1);
  assert.equal(chance([0, 0, 0, 0, 0], [2, 2, 2, 2, 2]), 2 / 252);
});

test('it says there is a difference only when the pass mark is met', () => {
  const rounds = (voice, ...outs) => outs.map((out) => ({ voice, out }));
  assert.equal(outcome([...rounds(false, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0), ...rounds(true, 2, 3, 1, 2, 0, 2, 3, 1, 2, 4)]).answer, 'more miscounting with the voice');
  assert.equal(outcome([...rounds(true, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0), ...rounds(false, 2, 3, 1, 2, 0, 2, 3, 1, 2, 4)]).answer, 'less miscounting with the voice');
  const even = outcome([...rounds(false, 1, 0, 2, 0, 1, 0, 1, 0, 2, 0), ...rounds(true, 0, 2, 1, 0, 1, 1, 0, 2, 0, 1)]);
  assert.equal(even.answer, 'no difference shown');
  assert.deepEqual(even.quiet, { rounds: 10, slipped: 5, out: 7 });
});

test('it can be stopped and carried on, and a round that can\'t stand comes round again', () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'lost-count-fair-')), file = path.join(folder, 'fair-test.json');
  const camera = (n) => ({ n, low: n, high: n, void: false });
  let play = fairTest(file, rng(5));
  const first = play.state().next;
  assert.deepEqual([play.state().done, play.state().of], [0, 20]);
  play.add({ said: null, counted: camera(4), broke: 'moved', seconds: 9 });
  assert.deepEqual([play.state().done, play.state().of], [0, 20]);
  for (let i = 0; i < 19; i++) play.add({ said: 12, counted: camera(play.state().next.length), seconds: 50 });
  play = fairTest(file, rng(99));   // another day
  assert.deepEqual([play.state().done, play.state().next, play.state().result], [19, first, null]);
  const { result, next } = play.add({ said: 12, counted: camera(first.length), seconds: 50 });
  assert.equal(next, null);
  assert.equal(result.quiet.rounds + result.voice.rounds, 20);
  assert.equal(result.quiet.out, result.voice.out);   // the same lengths and the same answer on both sides
  assert.equal(result.p, 1);
  const kept = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.equal(kept.rounds.length, 21);
  assert.deepEqual(Object.keys(kept.rounds[1]).sort(), ['camera', 'high', 'length', 'low', 'out', 'said', 'seconds', 'voice', 'void', 'why']);   // totals only
  fs.rmSync(folder, { recursive: true });
});
