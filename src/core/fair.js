// The fair test: does the voice really make this player miscount? Same lengths, with and without it, in an order drawn by chance.
// The rules here were fixed before the first round was played. They're written out in evidence/fair-test.md.

export const LENGTHS = [12, 12, 13, 13, 14, 14, 15, 15, 16, 16];   // breaths. Each is played once quiet and once with the voice
export const PASS = 0.05;

/** Every round to play, shuffled. */
export function draw(rand) {
  const all = LENGTHS.flatMap((length) => [{ length, voice: false }, { length, voice: true }]);
  for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
  return all;
}

/**
 * The chance of a gap this big in either direction if the voice made no difference: every way of dealing the same
 * misses into two groups is tried, and we count how many give a gap at least as big.
 */
export function chance(quiet, voice) {
  const all = [...quiet, ...voice], total = all.reduce((a, b) => a + b, 0), mean = (total * voice.length) / all.length;
  const real = Math.abs(voice.reduce((a, b) => a + b, 0) - mean);
  // ways[k].get(s): how many ways to pick k rounds whose misses add up to s
  const ways = Array.from({ length: voice.length + 1 }, () => new Map());
  ways[0].set(0, 1);
  for (const miss of all) for (let k = voice.length - 1; k >= 0; k--) for (const [s, n] of ways[k]) ways[k + 1].set(s + miss, (ways[k + 1].get(s + miss) ?? 0) + n);
  let far = 0, every = 0;
  for (const [s, n] of ways[voice.length]) { every += n; if (Math.abs(s - mean) >= real - 1e-9) far += n; }
  return far / every;
}

/** done: { voice, out }[], only rounds that stood. out: breaths between the answer and the camera's range. */
export function outcome(done) {
  const side = (voice) => done.filter((r) => r.voice === voice).map((r) => r.out);
  const quiet = side(false), voice = side(true), sum = (a) => a.reduce((x, y) => x + y, 0);
  const p = quiet.length && voice.length ? chance(quiet, voice) : 1;
  const more = sum(voice) / (voice.length || 1) - sum(quiet) / (quiet.length || 1);
  return {
    quiet: { rounds: quiet.length, slipped: quiet.filter(Boolean).length, out: sum(quiet) },
    voice: { rounds: voice.length, slipped: voice.filter(Boolean).length, out: sum(voice) },
    p, answer: p >= PASS ? 'no difference shown' : more > 0 ? 'more miscounting with the voice' : 'less miscounting with the voice',
  };
}
