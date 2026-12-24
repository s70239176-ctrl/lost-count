import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { heights } from '../../src/app/strip.js';
import { pack, unpack } from '../../src/core/link.js';

const round = JSON.parse(fs.readFileSync(new URL('../../web/round.json', import.meta.url), 'utf8'));
const counted = { low: 17, high: 17, breaths: round.breaths.map(([t, top], i) => ({ t, top, sure: i !== 4 })) };
const height = heights(round.line, round.begin, round.stop);
const text = pack({ height, from: round.begin, to: round.stop, counted, said: 15 });

test('a round comes out of a link as it went in', () => {
  const back = unpack(text), long = round.stop - round.begin;
  assert.deepEqual([back.begin, back.said, back.low, back.high, back.breaths.length], [0, 15, 17, 17, 17]);
  assert.ok(Math.abs(back.stop - long) < 0.06);
  back.breaths.forEach((b, i) => {
    assert.ok(Math.abs(b.top - (round.breaths[i][1] - round.begin)) < 0.06);
    assert.equal(b.sure, i !== 4);
  });
  const again = heights(back.line, 0, back.stop);
  let furthest = 0;
  for (let t = 1; t < long - 1; t += 0.05) furthest = Math.max(furthest, Math.abs(again(t) - height(t + round.begin)));
  assert.ok(furthest < 0.2, `the line moved by up to ${furthest.toFixed(2)} of its height`);
});

test('it is short, and safe to put in an address', () => {
  assert.ok(text.length < 420, `${text.length} letters`);
  assert.match(text, /^[\w-]+$/);
});

test('it holds no date and no name, only numbers from the start of the round', () => {
  const later = pack({ height: (t) => height(t - 1e6), from: round.begin + 1e6, to: round.stop + 1e6, counted: { ...counted, breaths: counted.breaths.map((b) => ({ ...b, t: b.t + 1e6, top: b.top + 1e6 })) }, said: 15 });
  const a = unpack(text), b = unpack(later);
  assert.ok(a.breaths.every((x, i) => Math.abs(x.top - b.breaths[i].top) < 0.11 && Math.abs(x.t - b.breaths[i].t) < 0.11));
  assert.ok(a.line.every(([t, v], i) => t === b.line[i][0] && Math.abs(v - b.line[i][1]) < 0.02));
});

test('a round of any length and any timing comes back whole', () => {
  let letters = 0;
  for (let i = 0; i < 3000; i++) {
    const from = 1000 * Math.random(), long = 15 + 225 * Math.random(), breaths = [];   // 240 seconds is the longest a round can be
    for (let t = from - 1.5 * Math.random(); breaths.length < 59; ) { const top = t + 0.7 + Math.random() * 2; if (top > from + long) break; if (top > from) breaths.push({ t, top, sure: Math.random() < 0.9 }); t = top + Math.random() * 2; }
    const n = breaths.length, sent = pack({ height: Math.random, from, to: from + long, counted: { low: Math.max(0, n - 1), high: n, breaths }, said: n });
    const back = unpack(sent);
    letters = Math.max(letters, sent.length);
    assert.ok(back, `${long} seconds, ${n} breaths`);
    assert.ok(Math.abs(back.stop - long) <= 0.0501 && back.breaths.length === n);
  }
  assert.ok(letters < 2000, `${letters} letters`);
});

test('a link that was cut short, changed or made up is refused', () => {
  for (let cut = 1; cut < text.length; cut += 7) assert.equal(unpack(text.slice(0, -cut)), null);
  let missed = 0;
  for (let i = 0; i < text.length; i++) if (unpack(text.slice(0, i) + (text[i] === 'A' ? 'B' : 'A') + text.slice(i + 1))) missed++;
  assert.equal(missed, 0);
  for (const bad of ['', 'A', null, undefined, '<img src=x onerror=alert(1)>', 'B'.repeat(300), 'A'.repeat(5000)]) assert.equal(unpack(bad), null);
});
