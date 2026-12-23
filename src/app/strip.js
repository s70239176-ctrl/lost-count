// The breathing line, drawn like a photo-finish strip: every breath numbered where it topped out.
import { DEFAULTS, HZ, even } from '../core/breaths.js';

const NS = 'http://www.w3.org/2000/svg';
const make = (name, attributes, text) => {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attributes)) e.setAttribute(k, v);
  if (text !== undefined) e.textContent = text;
  return e;
};

/** Takes the slow drift out by a moving average, so the strip sits level. */
function level(line) {
  const reach = 4 * HZ;
  const sums = [0];
  for (const v of line) sums.push(sums.at(-1) + v);
  return line.map((v, i) => {
    const a = Math.max(0, i - reach), b = Math.min(line.length, i + reach);
    return v - (sums[b] - sums[a]) / (b - a);
  });
}

/** How high the line stands at any time, from 0 (lowest) to 1 (highest). */
export function heights(chest, from, to) {
  const { line } = even(chest, from, to, DEFAULTS.gap);
  const flat = level(line);
  const sorted = [...flat].sort((a, b) => a - b);
  const low = sorted[Math.floor(sorted.length * 0.01)] ?? 0, high = sorted[Math.floor(sorted.length * 0.99)] ?? 1;
  return (t) => {
    if (!flat.length) return 0.5;
    const at = Math.max(0, Math.min(flat.length - 1, (t - from) * HZ)), i = Math.floor(at);
    const v = flat[i] + ((flat[i + 1] ?? flat[i]) - flat[i]) * (at - i);
    return (Math.min(high, Math.max(low, v)) - low) / (high - low || 1);
  };
}

/** A path for the line between two times, in a box of the given size. */
export function path(height, from, to, width, tall) {
  const n = Math.max(2, Math.round((to - from) * HZ));
  return `M${Array.from({ length: n }, (_, i) => {
    const part = i / (n - 1);
    return `${(part * width).toFixed(1)} ${(tall - height(from + part * (to - from)) * tall).toFixed(1)}`;
  }).join('L')}`;
}

/**
 * counted: from Round.result(). said: your answer, or null. width: pixels to fill. Narrow screens get more than one row.
 * Breaths past your number are lit, because we know how many you missed but not which ones.
 */
export function strip(chest, counted, from, to, said = null, width = 1100) {
  const tall = width < 600 ? 84 : 140, top = 40, foot = 24;
  const rows = Math.max(1, Math.ceil((counted.n * 34) / width));
  const height = heights(chest, from, to);
  const spare = said !== null && said < counted.low;
  const firstLit = spare ? counted.breaths[said] : null;
  const litFrom = !spare ? Infinity : !firstLit ? to : said ? (counted.breaths[said - 1].top + firstLit.t) / 2 : from;
  const all = document.createElement('div');
  all.setAttribute('role', 'img');
  all.setAttribute('aria-label', `The breathing during the round, with ${counted.n} breaths numbered.${firstLit ? ` Breaths ${said + 1} to ${counted.n} are marked.` : ''}`);

  for (let row = 0; row < rows; row++) {
    const a = from + ((to - from) * row) / rows, b = from + ((to - from) * (row + 1)) / rows;
    const x = (t) => ((t - a) / (b - a)) * width;
    const svg = make('svg', { viewBox: `0 0 ${width} ${top + tall + (row === rows - 1 ? foot : 10)}`, class: 'strip', 'aria-hidden': 'true' });
    if (litFrom < b) svg.append(make('rect', { x: Math.max(0, x(litFrom)), y: 0, width: width - Math.max(0, x(litFrom)), height: top + tall, class: 'lit' }));
    counted.breaths.forEach((breath, i) => {
      if (breath.top < a || breath.top >= b) return;
      const at = x(breath.top), kind = `${spare && i >= said ? 'over' : ''} ${breath.sure ? '' : 'unsure'}`.trim();
      svg.append(make('line', { x1: at, x2: at, y1: top - 8, y2: top + tall, class: `tick ${kind}` }));
      svg.append(make('circle', { cx: at, cy: top + tall - height(breath.top) * tall, r: 4.5, class: `dot ${kind}` }));
      svg.append(make('text', { x: Math.min(width - 11, Math.max(11, at)), y: top - 15, class: `number ${kind}` }, String(i + 1)));
    });
    svg.append(make('path', { d: path(height, a, b, width, tall), class: 'line', transform: `translate(0 ${top})` }));
    svg.append(make('line', { x1: 0, x2: width, y1: top + tall + 0.5, y2: top + tall + 0.5, class: 'ground' }));
    if (row === rows - 1) {
      svg.append(make('text', { x: rows > 1 ? width : 0, y: top + tall + 19, class: rows > 1 ? 'time end' : 'time' }, rows > 1 ? `${Math.round(to - from)} seconds` : 'Start'));
      if (rows === 1) svg.append(make('text', { x: width, y: top + tall + 19, class: 'time end' }, `Stop, ${Math.round(to - from)} seconds`));
    }
    all.append(svg);
  }
  return all;
}
