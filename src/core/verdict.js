// What we say when you answer. It never says what a slip means about you.
import { word } from './voice.js';

const many = (n) => (n === 1 ? 'one' : word(n));

const REASONS = {
  moved: 'You moved, so the camera can\'t be sure.',
  'no signal': 'The camera lost sight of your chest.',
  dropped: 'The connection to Presage dropped.',
  hidden: 'This window was hidden for part of the round.',
  doubts: 'Too many of those breaths were hard to read.',
};

/**
 * said: your answer. counted: from Round.result(). broke: why the round can't stand, if something went wrong.
 * kind: 'held', 'draw', 'missed', 'extra' or 'void'.
 */
export function verdict(said, counted, broke = null) {
  if (broke || counted.void) return { kind: 'void', by: 0, title: 'This round doesn\'t count.', note: `${REASONS[broke ?? 'doubts']} Same length again.` };
  const { low, high, n } = counted;
  const real = low === high ? `${n}` : `${low} or ${high}`.replace(/^(\d+) or (\d+)$/, (_, a, b) => (b - a > 1 ? `${a} to ${b}` : `${a} or ${b}`));
  const by = said < low ? low - said : said > high ? said - high : 0;
  const title = by ? `You said ${said}. It was ${real}.` : `You said ${said}. So did the camera.`;
  if (!by) return { kind: 'held', by, title: low === high ? title : `You said ${said}. The camera saw ${real}.`, note: low === high ? 'You held it.' : 'One breath was hard to read, so your answer stands.' };
  if (by === 1) return { kind: 'draw', by, title, note: 'One apart is a draw. Same length again.' };
  return said < low
    ? { kind: 'missed', by, title, note: `You missed ${many(by)}.` }
    : { kind: 'extra', by, title, note: `You counted ${many(by)} that didn't happen.` };
}

/**
 * Your one change a round. strike: which breath wasn't one, counting from 0. missed: true if the camera missed one.
 * Striking out a breath it wasn't sure of settles that doubt.
 */
export function challenge(counted, { strike = null, missed = false }) {
  if (missed) return { ...counted, n: counted.n + 1, low: counted.low + 1, high: counted.high + 1 };
  const breath = counted.breaths[strike];
  if (!breath) return counted;
  return {
    ...counted,
    breaths: counted.breaths.filter((b) => b !== breath),
    n: counted.n - 1,
    low: breath.sure ? counted.low - 1 : counted.low,
    high: counted.high - 1,
  };
}
