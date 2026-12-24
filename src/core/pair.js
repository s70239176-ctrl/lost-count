// Two voices in one round. One gives the camera's count. The other starts with it, then drifts away.
// They speak in the same way, one number just after a breath, so only the numbers can give the liar away.

/** What the voices are called: how high they sound is the one thing anyone can tell apart. */
export const VOICES = ['high', 'low'];

/**
 * Seconds a voice waits after a breath before it speaks. The camera sometimes takes back a breath it has just counted.
 * On our own rounds this wait halved the wrong numbers, from 4 in 215 to 2 in 207.
 */
export const HOLD = 0.6;

const DRIFTS = [0.3, 0.5, 0.75];   // how far into the round the liar drifts by one more
const SHORT = 14;                  // a round of fewer breaths than this only has room for two drifts
const SAME = 0.5;                  // seconds a breath's top can shift between the live count and the final one
const LONGEST_SILENCE = 2;         // breaths in a row that one voice can leave to the other

export class Pair {
  /** rand: from rng(). length: breaths in this round. */
  constructor({ rand, length }) {
    this.rand = rand;
    this.honest = rand() < 0.5 ? 'high' : 'low';
    this.liar = this.honest === 'high' ? 'low' : 'high';
    this.way = rand() < 0.5 ? -1 : 1;
    this.quiet = length - 1 - Math.floor(rand() * 2);   // from here on neither speaks, so nobody can wait for the last number
    this.drifts = DRIFTS.slice(0, length < SHORT ? 2 : 3).map((part, i) => Math.max(2 * (i + 1), Math.round(length * part + rand() * 2 - 1)));
    for (let i = this.drifts.length - 1, most = this.quiet - 2; i >= 0; i--, most = this.drifts[i + 1] - 2) this.drifts[i] = Math.min(this.drifts[i], most);   // room to speak after each one
    this.last = { high: 0, low: 0 };
    this.silent = { high: 0, low: 0 };
  }

  /** Who speaks after this many breaths, in order: one of them, both, or nobody. */
  turn(count) {
    if (count >= this.quiet) return [];
    const first = this.rand() < 0.5 ? 'high' : 'low', other = first === 'high' ? 'low' : 'high';
    const both = this.rand() < 0.35 || this.silent[other] >= LONGEST_SILENCE || count === this.quiet - 1;
    for (const who of VOICES) this.silent[who]++;
    return both ? [first, other] : [first];
  }

  /** How far the liar has drifted after this many breaths. */
  off(count) { return this.way * this.drifts.filter((at) => count >= at).length; }

  /** The number this voice gives now, or null if it would have to repeat itself or go backwards. */
  number(who, count) {
    const n = count + (who === this.honest ? 0 : this.off(count));
    if (n <= this.last[who]) return null;
    this.last[who] = n;
    this.silent[who] = 0;
    return n;
  }
}

/**
 * How far out each voice's last number was, against the camera's final count of the breaths it had seen by then.
 * spoken: { n, who, upTo }[], where upTo is when the newest breath it had seen topped out. breaths: from the final count.
 * stands: false if the camera changed its mind after the honest voice had spoken, so neither voice was right.
 */
export function judge(pair, spoken, breaths) {
  const out = (who) => {
    const last = spoken.filter((s) => s.who === who).at(-1);
    return last ? last.n - breaths.filter((b) => b.top <= last.upTo + SAME).length : 0;
  };
  const outs = { high: out('high'), low: out('low') };
  return { ...outs, honest: pair.honest, liar: pair.liar, stands: outs[pair.honest] === 0 && outs[pair.liar] !== 0 };
}

/** What we say about the voice you believed. */
export function trust(pick, judged) {
  if (!judged.stands) return 'The camera changed its count after the honest voice had spoken, so your choice of voice doesn\'t count.';
  return pick === judged.honest ? 'You believed the honest voice.' : 'You believed the wrong voice.';
}
