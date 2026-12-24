import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { follow } from '../../src/app/follow.js';

// Plays the published round as if it were live: readings 0.35 s late, handed over five times a second, drawn thirty times a second.
test('the live band moves smoothly between bursts of readings, and never runs past the newest one', () => {
  const { line } = JSON.parse(fs.readFileSync(new URL('../../web/round.json', import.meta.url), 'utf8'));
  let clock = 0, before = null, t = 0;
  const live = follow(() => clock), steps = [];
  for (let frame = 0; frame < 46 * 30; frame++) {
    clock = frame / 30;
    const have = line.filter(([at]) => at <= clock - 0.35);
    if (frame % 6 === 0) live.take(have);
    if (clock < 6) continue;
    const next = live.now(), h = live.height(next);
    assert.ok(next >= t, 'time never runs backwards');
    assert.ok(next <= have.at(-1)[0] + 1e-9, 'never past the newest reading');
    t = next;
    if (before !== null) steps.push(Math.abs(h - before));
    before = h;
  }
  steps.sort((a, b) => a - b);
  assert.ok(steps.at(-1) < 0.12, `the biggest step is ${steps.at(-1).toFixed(3)} of the full height`);
  assert.ok(steps[Math.floor(steps.length * 0.99)] < 0.08);
});
