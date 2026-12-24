import assert from 'node:assert/strict';
import test from 'node:test';
import { ROUNDS, Round, broken, pickLength, timeIn } from '../../src/core/round.js';
import { challenge, verdict } from '../../src/core/verdict.js';
import { HIGHEST, phrase, rng, word } from '../../src/core/voice.js';
import { every, line } from './made-up.js';

/** Plays a line to a round as if live, with readings arriving late. */
function play(chest, length, late = 0.8) {
  const round = new Round({ length, from: 0 });
  const said = [];
  for (let t = 2; t < chest.at(-1)[0]; t += 0.2) {
    const event = round.step(chest.filter(([x]) => x <= t - late), t);
    if (event) said.push([event, t]);
  }
  return { round, said };
}

test('a round begins and stops as you breathe out, and counts exactly', () => {
  for (const gap of [3.3, 4, 5]) {
    const at = every(gap, 120);
    const chest = line(at, { sec: 120, noise: 0.1 });
    const { round, said } = play(chest, 9);
    assert.deepEqual(said.map((s) => s[0]), ['begin', 'stop'], `every ${gap} s`);
    const [begin, stop] = said.map((s) => s[1]);
    assert.ok(begin > 20, 'it settles first');
    for (const t of [begin, stop]) assert.ok(at.every((a) => t < a || t > a + 1.2), `not during a breath in, every ${gap} s`);
    const real = at.filter((a) => a > begin && a < stop).length;
    assert.equal(round.result(chest).n, real);
    assert.equal(real, 9);
  }
});

test('with quick breathing, a breath under way at "Begin" or "Stop" is a doubt, and the real count stays in range', () => {
  for (const gap of [2.6, 2.7, 2.8, 2.9]) {
    const at = every(gap, 90);
    const chest = line(at, { sec: 90, noise: 0.1 });
    const { round, said } = play(chest, 9);
    const [begin, stop] = said.map((s) => s[1]);
    const clear = at.filter((a) => a > begin - 0.3 && a + 1.2 < stop + 0.3).length;   // breaths in that anyone would count: a hair either side is fine
    const { low, high } = round.result(chest);
    assert.ok(low <= clear && high >= clear, `every ${gap} s: ${low} to ${high}, really ${clear}`);
  }
});

test('it does not begin until the breathing is steady', () => {
  const { said } = play(line(every(4, 60), { size: (i) => (i % 2 ? 0.45 : 1) }), 5);
  assert.deepEqual(said, []);
});

test('moving, losing you, dropping out or hiding the window voids a round', () => {
  const codes = [[0, 'kOk'], [10, 'kExcessiveMotion'], [10.5, 'kOk'], [20, 'kChestNotVisible'], [22, 'kOk']];
  assert.equal(timeIn(codes, ['kExcessiveMotion'], 0, 30), 0.5);
  assert.equal(timeIn(codes, ['kChestNotVisible'], 21, 30), 1);
  assert.equal(broken({ codes, from: 0, to: 30 }), 'moved');
  assert.equal(broken({ codes, from: 12, to: 30 }), 'no signal');
  assert.equal(broken({ codes, from: 23, to: 30 }), null);
  assert.equal(broken({ codes, from: 23, to: 30, error: 'kNetworkError' }), 'dropped');
  assert.equal(broken({ codes, from: 23, to: 30, hidden: true }), 'hidden');
});

test('rounds get longer', () => {
  const rand = rng(5);
  ROUNDS.forEach((r, i) => {
    for (let k = 0; k < 200; k++) { const n = pickLength(r, rand); assert.ok(n >= r.least && n <= r.most); }
    if (i) assert.ok(r.least > ROUNDS[i - 1].most);
  });
});

test('the voice climbs, starts one to three away, and never starts on the real number', () => {
  const rand = rng(9);
  for (let count = 1; count <= 30; count++) {
    for (let k = 0; k < 100; k++) {
      const numbers = phrase(rand, count);
      const away = Math.abs(numbers[0] - count);
      assert.ok(away >= 1 && away <= 3 && numbers[0] >= 1);
      assert.ok(numbers.every((n, i) => n <= HIGHEST && (!i || n === numbers[i - 1] + 1)));
    }
  }
  assert.deepEqual([1, 19, 20, 21, 59].map(word), ['one', 'nineteen', 'twenty', 'twenty-one', 'fifty-nine']);
});

test('the verdict', () => {
  const sure = { n: 14, low: 14, high: 14, void: false }, range = { n: 14, low: 13, high: 14, void: false };
  const kind = (said, counted, broke) => verdict(said, counted, broke).kind;
  assert.deepEqual([12, 13, 14, 15, 16].map((s) => kind(s, sure)), ['missed', 'draw', 'held', 'draw', 'extra']);
  assert.deepEqual([11, 12, 13, 14, 15].map((s) => kind(s, range)), ['missed', 'draw', 'held', 'held', 'draw']);
  assert.equal(verdict(12, sure).title, 'You said 12. It was 14.');
  assert.equal(verdict(12, sure).note, 'You missed two.');
  assert.equal(verdict(13, range).title, 'You said 13. The camera saw 13 or 14.');
  assert.equal(kind(14, { ...sure, void: true }), 'void');
  assert.match(verdict(null, sure, 'moved').note, /You moved/);
});

test('nothing it says is about your mind or your health', () => {
  const words = [];
  for (const broke of [null, 'moved', 'no signal', 'dropped', 'hidden']) for (const said of [10, 13, 14, 18]) { const v = verdict(said, { n: 14, low: 14, high: 14, void: false }, broke); words.push(v.title, v.note); }
  assert.doesNotMatch(words.join(' '), /attention|focus|memory|mindful|stress|accura|patient|trial|health|calm|relax/i);
});

test('one change a round: striking out a breath takes one off, and settles a doubt about that breath', () => {
  const sure = { n: 3, low: 3, high: 3, void: false, breaths: [{ sure: true }, { sure: true }, { sure: true }] };
  assert.deepEqual((({ n, low, high, breaths }) => [n, low, high, breaths.length])(challenge(sure, { strike: 1 })), [2, 2, 2, 2]);
  const unsure = { n: 3, low: 2, high: 3, void: false, breaths: [{ sure: true }, { sure: false }, { sure: true }] };
  assert.deepEqual((({ n, low, high }) => [n, low, high])(challenge(unsure, { strike: 1 })), [2, 2, 2]);
  assert.equal(verdict(4, challenge(sure, { missed: true })).kind, 'held');
  assert.equal(challenge(sure, { strike: 9 }), sure);
});
