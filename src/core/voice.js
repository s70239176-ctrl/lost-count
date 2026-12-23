// What the voice says. It counts upwards near your real total, one to three away, and your live breathing aims it.

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
  'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty'];

/** The highest number the voice can say. */
export const HIGHEST = 59;

export const word = (n) => (n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : ''));

/** A small seeded generator, so a round can be repeated exactly in a test. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Three or four numbers in order. The first is one to three away from the real count, never the count itself. */
export function phrase(rand, count) {
  const away = 1 + Math.floor(rand() * 3);
  const below = count - away >= 1 && rand() < 0.5;
  const start = below ? count - away : count + away;
  const length = 3 + Math.floor(rand() * 2);
  return Array.from({ length }, (_, i) => Math.min(HIGHEST, start + i));
}

/** Silence before the next phrase, in milliseconds. */
export const pause = (rand) => 600 + rand() * 900;
