import assert from 'node:assert/strict';
import test from 'node:test';
import { breaths, count, read } from '../../src/core/breaths.js';
import { every, line } from './made-up.js';

test('counts steady breathing, slow or quick, with noise and drift', () => {
  for (const gap of [2.8, 3.3, 4.5, 6]) {
    const at = every(gap);
    const found = breaths(line(at, { noise: 0.15, drift: 0.05 }), 0, 60);
    assert.equal(found.length, at.length, `every ${gap} s`);
    assert.ok(found.slice(1).every((b, i) => Math.abs(b.t - at[i + 1]) < 0.7), `times at ${gap} s`);
  }
});

test('a sigh is one breath, and so is a double peak', () => {
  const at = every(4);
  assert.equal(breaths(line(at, { size: (i) => (i === 5 ? 3 : 1) }), 0, 60).length, at.length);
  const bumpy = line(at).map(([t, v]) => [t, v + (at.some((a) => t > a + 1.5 && t < a + 2) ? 0.12 : 0)]);
  assert.equal(breaths(bumpy, 0, 60).length, at.length);
});

test('a half-size breath is unsure, and a ripple is nothing', () => {
  const at = every(4);
  const half = breaths(line(at, { size: (i) => (i === 6 ? 0.52 : 1) }), 0, 60);
  assert.equal(half.length, at.length);
  assert.deepEqual(half.map((b, i) => (b.sure ? -1 : i)).filter((i) => i >= 0), [6]);
  assert.equal(breaths(line(at, { size: (i) => (i === 6 ? 0.15 : 1) }), 0, 60).length, at.length - 1);
});

test('a breath just too small to count is reported as a near miss, and widens the range', () => {
  const at = every(4);
  const { breaths: found, nearly } = read(line(at, { size: (i) => (i === 6 ? 0.34 : 1) }), 0, 60);
  assert.equal(found.length, at.length - 1);
  assert.equal(nearly.length, 1);
  assert.ok(Math.abs(nearly[0].t - at[6]) < 1.5);
  const steady = [1, 5, 9, 13, 17, 21].map((t) => ({ t, top: t + 1, sure: true }));
  const c = count(steady, 0, 24, [{ t: 11, close: 0.9 }, { t: 40, close: 0.9 }]);
  assert.deepEqual([c.n, c.low, c.high, c.void, c.doubts.map((d) => d.why)], [6, 6, 7, false, ['nearly']]);
  assert.deepEqual(read(line(at, { noise: 0.15, drift: 0.05 }), 0, 60).nearly, []);
});

test('a gap in the readings makes the breath there unsure', () => {
  const found = breaths(line(every(4), { skip: (t) => t > 25.2 && t < 26.6 }), 0, 60);
  assert.ok(found.some((b) => !b.sure && Math.abs(b.t - 25) < 1.5));
  assert.ok(found.filter((b) => !b.sure).length <= 2);
});

test('a big movement is flagged, and does not hide the breaths around it', () => {
  const at = every(4);
  const moved = line(at).map(([t, v]) => [t, v + (t > 30 && t < 34 ? 6 * Math.sin((Math.PI * (t - 30)) / 4) : 0)]);
  const found = breaths(moved, 0, 60);
  assert.ok(found.some((b) => b.moved && b.t > 28 && b.t < 33));
  assert.ok(found.filter((b) => b.sure && (b.t < 27 || b.t > 37)).length >= at.length - 4);
});

test('one doubt gives a range, two void the round', () => {
  const b = (t, more = {}) => ({ t, top: t + 1, sure: true, ...more });
  const steady = [1, 5, 9, 13, 17, 21].map((t) => b(t));
  const calm = count(steady, 0, 24);
  assert.deepEqual([calm.n, calm.low, calm.high, calm.void], [6, 6, 6, false]);
  const small = steady.map((x, i) => (i === 2 ? { ...x, sure: false } : x));
  assert.deepEqual([count(small, 0, 24).low, count(small, 0, 24).high, count(small, 0, 24).void], [5, 6, false]);
  const two = small.map((x, i) => (i === 4 ? { ...x, sure: false, moved: true } : x));
  assert.deepEqual(count(two, 0, 24).doubts.map((d) => d.why), ['small', 'big swing']);
  assert.equal(count(two, 0, 24).void, true);
});

test('a long pause could hide a breath, in the middle or at either end', () => {
  const steady = [1, 5, 9, 13, 17, 21].map((t) => ({ t, top: t + 1, sure: true }));
  const why = (list, from, to) => count(list, from, to).doubts.map((d) => d.why);
  assert.deepEqual(why(steady.filter((_, i) => i !== 3), 0, 24), ['pause']);
  assert.deepEqual(why(steady, 0, 30), ['pause']);
  assert.deepEqual(why(steady, -8, 24), ['pause']);
  assert.deepEqual(why(steady, 0, 24), []);
});

test('no readings means no breaths', () => assert.deepEqual(breaths([], 0, 30), []));
