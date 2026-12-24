// The breathing line, printed like a photo finish: every breath numbered where it topped out, and what the voice said below.
import { DEFAULTS, HZ, even } from '../core/breaths.js';
import { INK, PAPER, RED, RULE, SOFT, outline } from './figures.js';

const NS = 'http://www.w3.org/2000/svg';
const FONT = 'Bahnschrift, "DIN Alternate", "Segoe UI", system-ui, sans-serif';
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

/** A small number in the game's own numerals, centred on x with its foot at y. */
function numeral(value, x, y, size, colour) {
  const { parts, width } = outline(value, 38, 19), scale = size / 100;
  const g = make('g', { class: 'number', transform: `translate(${(x - (width * scale) / 2).toFixed(1)} ${(y - size).toFixed(1)}) scale(${scale})`, fill: 'none', stroke: colour, 'stroke-width': 19, 'stroke-linejoin': 'round' });
  g.innerHTML = parts;
  return g;
}

/**
 * counted: from Round.result(). said: your answer, or null. voice: [seconds, number, who][]. struck: a breath you struck out.
 * Two voices get a row each, the higher one on top.
 * width: pixels to fill. Narrow screens get more than one row. tall: the most height for the breathing itself.
 * The strip turns to its negative after your number, because we know how many you missed but not which ones.
 */
export function strip(chest, counted, from, to, { said = null, width = 1100, voice = [], struck = null, small = false, tall: most = 150 } = {}) {
  const top = small ? 26 : 50, tall = small ? 54 : width < 600 ? 72 : Math.round(Math.max(90, Math.min(150, most))), foot = small ? 6 : 50, two = voice.some(([, , who]) => who), deep = two ? 20 : 0;
  const rows = width > 700 ? 1 : Math.max(1, Math.ceil((counted.n * 58) / width));
  const height = heights(chest, from, to);
  const spare = said !== null && said < counted.low;
  const firstLost = spare ? counted.breaths[said] : null;
  const lostFrom = !spare ? Infinity : !firstLost ? to : said ? (counted.breaths[said - 1].top + firstLost.t) / 2 : from;
  const all = document.createElement('div');
  all.className = 'strip';
  all.setAttribute('role', 'group');
  all.setAttribute('aria-label', `The breathing during the round, with ${counted.n} breaths numbered.${firstLost ? ` Breaths ${said + 1} to ${counted.n} are the ones past your number.` : ''}`);
  all.lostFrom = lostFrom;

  for (let row = 0; row < rows; row++) {
    const a = from + ((to - from) * row) / rows, b = from + ((to - from) * (row + 1)) / rows;
    const x = (t) => ((t - a) / (b - a)) * width, base = top + tall;
    const svg = make('svg', { xmlns: NS, viewBox: `0 0 ${width} ${base + foot + deep}`, width: '100%', 'font-family': FONT });
    Object.assign(svg.dataset, { a, b });
    const lost = Math.max(0, x(lostFrom));
    if (lostFrom < b) svg.append(make('rect', { x: lost, y: 0, width: width - lost, height: base, fill: INK }));

    // The line itself: one upright stroke every four pixels, as tall as the breath.
    const ink = [], paper = [];
    for (let at = 2; at < width; at += 4) (at < lost || lostFrom >= b ? ink : paper).push(`M${at} ${base}V${(base - 3 - height(a + (at / width) * (b - a)) * (tall - 3)).toFixed(1)}`);
    if (ink.length) svg.append(make('path', { d: ink.join(''), stroke: INK, 'stroke-width': 1.8, fill: 'none' }));
    if (paper.length) svg.append(make('path', { d: paper.join(''), stroke: PAPER, 'stroke-width': 1.8, fill: 'none' }));
    svg.append(make('rect', { x: 0, y: base, width, height: small ? 1.5 : 3, fill: INK }));

    counted.breaths.forEach((breath, i) => {
      if (breath.top < a || breath.top >= b) return;
      const over = spare && i >= said, colour = over ? PAPER : INK, size = small ? 11 : over ? 25 : 18;
      const half = Math.max(14, String(i + 1).length * size * 0.42), at = Math.min(width - half, Math.max(half, x(breath.top)));
      const g = make('g', { class: `breath${over ? ' over' : ''}${breath.sure ? '' : ' unsure'}`, 'data-breath': i });
      g.append(make('rect', { x: at - 16, y: 0, width: 32, height: base, fill: 'transparent' }));
      g.append(numeral(i + 1, at, small ? 17 : 34, size, colour));
      if (!breath.sure && !small) g.append(make('circle', { cx: at, cy: 7, r: 3.5, fill: 'none', stroke: colour, 'stroke-width': 1.6 }));
      svg.append(g);
    });
    if (struck && struck.top >= a && struck.top < b) {
      const at = Math.min(width - 14, Math.max(14, x(struck.top)));
      svg.append(make('path', { class: 'struck', d: `M${at - 9} 16L${at + 9} 34M${at + 9} 16L${at - 9} 34`, stroke: lostFrom < struck.top ? PAPER : INK, 'stroke-width': 3, fill: 'none' }));
    }

    if (!small) {
      const clear = {};
      for (const [t, n, who = 'high'] of voice) {
        if (t < a || t >= b) continue;
        const at = Math.min(width - 9, Math.max(9, x(t))), g = make('g', { class: `voice ${who}`, fill: RED });
        if (who === 'high') g.append(make('rect', { x: at - 1, y: base + 3, width: 2, height: 7 }));
        if (at - (clear[who] ?? -Infinity) >= 19) {   // with no room for the number, there's only the mark
          clear[who] = at;
          g.append(make('text', { x: at, y: base + 25 + (who === 'low' ? deep : 0), 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 600 }, String(n)));
        }
        svg.append(g);
      }
      for (let s = 0; s <= b - from; s += 10) {
        const at = x(from + s);
        if (at < 0 || at > width - 74) continue;
        svg.append(make('text', { x: at, y: base + 45 + deep, 'font-size': 13, fill: SOFT }, `${s} s`));
      }
      if (row === rows - 1) svg.append(make('text', { x: width, y: base + 45 + deep, 'text-anchor': 'end', 'font-size': 13, fill: SOFT }, `${Math.round(to - from)} s, stop`));
    }
    all.append(svg);
  }
  return all;
}

/** Shows which of the two voices was honest: its numbers turn to ink, and the liar's stay red. */
export function reveal(printed, honest) {
  for (const g of printed.querySelectorAll(`.voice.${honest}`)) g.setAttribute('fill', INK);
}

/** Saves a strip as a picture on this computer, with a line of words above it. */
export async function savePicture(from, words) {
  const rows = [...from.querySelectorAll('svg')], pad = 48, wide = 1600, scale = (wide - pad * 2) / rows[0].viewBox.baseVal.width;
  const tall = rows.reduce((sum, r) => sum + r.viewBox.baseVal.height * scale, 0);
  const canvas = Object.assign(document.createElement('canvas'), { width: wide, height: Math.round(tall + 190) });
  const g = canvas.getContext('2d');
  g.fillStyle = PAPER; g.fillRect(0, 0, wide, canvas.height);
  g.fillStyle = INK; g.font = `600 52px ${FONT}`; g.fillText(words, pad, 92);
  g.fillStyle = SOFT; g.font = `24px ${FONT}`; g.fillText('Lost count', wide - pad - g.measureText('Lost count').width, 88);
  let y = 128;
  for (const row of rows) {
    const copy = row.cloneNode(true), { width, height } = row.viewBox.baseVal;
    copy.removeAttribute('style'); copy.setAttribute('width', width * scale); copy.setAttribute('height', height * scale);
    const picture = new Image();
    picture.src = `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
    await picture.decode();
    g.drawImage(picture, pad, y);
    y += height * scale;
  }
  Object.assign(document.createElement('a'), { href: canvas.toDataURL('image/png'), download: 'lost-count.png' }).click();
}
