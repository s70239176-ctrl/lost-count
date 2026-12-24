import assert from 'node:assert/strict';
import test from 'node:test';
import { Pair, judge, trust } from '../../src/core/pair.js';
import { ROUNDS } from '../../src/core/round.js';
import { HIGHEST, rng } from '../../src/core/voice.js';

/** Plays a round where every breath is one second, and keeps what was said. */
function play(seed, length) {
  const pair = new Pair({ rand: rng(seed), length }), spoken = [];
  for (let count = 1; count < length; count++) for (const who of pair.turn(count)) { const n = pair.number(who, count); if (n !== null) spoken.push({ n, who, real: count, upTo: count + 0.2 }); }
  return { pair, spoken, breaths: Array.from({ length }, (_, i) => ({ top: i + 1 })) };
}
const many = (use) => { for (const { least, most, voices } of [...ROUNDS, { least: 8, most: 16, voices: 2 }]) if (voices === 2) for (let length = least; length <= most; length++) for (let seed = 1; seed <= 300; seed++) use(play(seed * 7919, length), length); };

test('one voice always gives the real count, and the other always ends away from it', () => {
  many(({ pair, spoken, breaths }) => {
    assert.ok(spoken.filter((s) => s.who === pair.honest).every((s) => s.n === s.real));
    const judged = judge(pair, spoken, breaths);
    assert.ok(judged.stands, JSON.stringify({ pair, spoken }));
    assert.equal(judged[pair.honest], 0);
    assert.ok(Math.abs(judged[pair.liar]) >= 1 && Math.abs(judged[pair.liar]) <= 3);
  });
});

test('nothing but the numbers gives the liar away', () => {
  let honest = 0, liar = 0, first = 0, rounds = 0, high = 0, above = 0;
  many(({ pair, spoken }) => {
    rounds++;
    honest += spoken.filter((s) => s.who === pair.honest).length;
    liar += spoken.filter((s) => s.who === pair.liar).length;
    if (spoken[0].who === pair.honest) first++;
    if (pair.honest === 'high') high++;
    if (pair.way > 0) above++;
    for (const who of ['high', 'low']) {
      const said = spoken.filter((s) => s.who === who).map((s) => s.n);
      assert.ok(said.every((n, i) => !i || n > said[i - 1]), 'both only ever climb');
      assert.ok(said.every((n) => n >= 1 && n <= HIGHEST));
    }
  });
  for (const share of [first, high, above]) assert.ok(Math.abs(share / rounds - 0.5) < 0.05, `${share} of ${rounds}`);
  assert.ok(liar / honest > 0.85 && liar / honest <= 1.02, `the liar spoke ${liar} times and the honest one ${honest}`);
});

test('both start out right, and both go quiet before the end', () => {
  many(({ spoken }, length) => {
    assert.ok(spoken.filter((s) => s.real < 2).every((s) => s.n === s.real));
    assert.ok(spoken.at(-1).real < length - 1);
  });
});

test('if the camera changes its mind after the honest voice spoke, your choice doesn\'t count', () => {
  const pair = { honest: 'low', liar: 'high' }, spoken = [{ upTo: 9.1, n: 9, who: 'low' }, { upTo: 9.1, n: 11, who: 'high' }];
  const nine = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((top) => ({ top })), eight = nine.slice(1);
  assert.deepEqual(judge(pair, spoken, nine), { high: 2, low: 0, honest: 'low', liar: 'high', stands: true });
  assert.equal(trust('low', judge(pair, spoken, nine)), 'You believed the honest voice.');
  assert.equal(trust('high', judge(pair, spoken, nine)), 'You believed the wrong voice.');
  assert.match(trust('low', judge(pair, spoken, eight)), /doesn't count/);
});
