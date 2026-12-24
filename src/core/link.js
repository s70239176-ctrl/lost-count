// A whole round in a link. Numbers only: the breathing line, when each breath came, the camera's count and the breather's answer.
// It goes after the # in the address, and browsers never send that part to a website.
// One letter for each reading, from 0 (lowest) to 63 (highest), six times a second.

/** The web page that plays a link. */
export const PLAY = 'https://s70239176-ctrl.github.io/lost-count/web/#r=';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const VERSION = 1, RATE = 6, TENTH = 0.1;
const MOST = LETTERS.length - 1;

const one = (n) => LETTERS[Math.max(0, Math.min(MOST, Math.round(n)))];
const two = (n) => { const v = Math.max(0, Math.min(4095, Math.round(n))); return LETTERS[v >> 6] + LETTERS[v & 63]; };

const readings = (tenths) => Math.floor((tenths * RATE) / 10) + 1;

/** Two letters worked out from all the others, so a link that lost its end is noticed. */
function check(text) {
  let sum = 7;
  for (const c of text) sum = (sum * 31 + LETTERS.indexOf(c) + 1) % 4093;
  return two(sum);
}

/** height(t): 0 to 1. counted: from Round.result(). said: the breather's answer. Times are written from the start of the round. */
export function pack({ height, from, to, counted, said }) {
  const tenths = Math.round((to - from) / TENTH);   // the reader only knows the length to a tenth, so the line is cut to match
  const breaths = counted.breaths.map((b) => two((b.t - from) / TENTH) + two((b.top - from) / TENTH) + one(b.sure ? 1 : 0));
  const line = Array.from({ length: readings(tenths) }, (_, i) => one(height(Math.min(to, from + i / RATE)) * MOST));
  const text = [one(VERSION), two(tenths), one(said), one(counted.low), one(counted.high), one(breaths.length), ...breaths, ...line].join('');
  return text + check(text);
}

/** The round in a link, laid out like web/round.json, or null if it isn't a whole one. */
export function unpack(text) {
  if (typeof text !== 'string' || text.length < 60 || text.length > 4000 || [...text].some((c) => !LETTERS.includes(c))) return null;
  const body = text.slice(0, -2);
  if (check(body) !== text.slice(-2)) return null;
  let at = 0;
  const read = (letters) => { let v = 0; for (let i = 0; i < letters; i++) v = v * 64 + LETTERS.indexOf(body[at++]); return v; };
  if (read(1) !== VERSION) return null;
  const long = read(2), stop = long * TENTH, said = read(1), low = read(1), high = read(1), many = read(1);
  const breaths = Array.from({ length: many }, () => ({ t: read(2) * TENTH, top: read(2) * TENTH, sure: read(1) === 1 }));
  const line = Array.from({ length: body.length - at }, (_, i) => [i / RATE, read(1) / MOST]);
  const whole = stop >= 10 && many >= 3 && low <= high && low <= many && line.length === readings(long)
    && breaths.every((b, i) => b.top >= b.t && (!i || b.t >= breaths[i - 1].top - 0.11));
  return whole ? { begin: 0, stop, said, low, high, breaths, line } : null;
}
