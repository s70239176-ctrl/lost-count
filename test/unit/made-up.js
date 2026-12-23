// Made-up breathing lines, where the right answer is known.

/** A bump at each time: 1.2 s up, 1.4 s down. */
export function line(at, { sec = 60, size = () => 1, noise = 0, drift = 0, skip = () => false } = {}) {
  const readings = [];
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5;
  for (let t = 0; t < sec; t += 0.033) {
    if (skip(t)) continue;
    let v = drift * t;
    at.forEach((a, i) => {
      const since = t - a;
      if (since > 0 && since < 2.6) v += size(i) * (since < 1.2 ? (1 - Math.cos((Math.PI * since) / 1.2)) / 2 : (1 + Math.cos((Math.PI * (since - 1.2)) / 1.4)) / 2);
    });
    readings.push([t, v + noise * random()]);
  }
  return readings;
}

/** Times this far apart, ending in time for the last breath to finish. */
export const every = (gap, sec = 60, from = 1) => Array.from({ length: Math.floor((sec - from - 2) / gap) + 1 }, (_, i) => from + i * gap);
