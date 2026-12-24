// Draws the README's moving picture (demo.svg) and the cover (cover.png) from the one real round in web/round.json.
// It uses the app's own numerals and strip, so the pictures can't drift from the game.
//   node docs/images/make-demo.js     cover.png needs Edge or Chrome
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { INK, PAPER, ringing, solid } from '../../src/app/figures.js';

const at = (name) => new URL(name, import.meta.url);
const round = JSON.parse(fs.readFileSync(at('../../web/round.json'), 'utf8'));
const WIDE = 1200, TALL = 560, PAD = 56, FONT = "Bahnschrift, 'DIN Alternate', 'Segoe UI', system-ui, -apple-system, sans-serif";

// ---- strip.js draws with the browser's document. This is just enough of one to draw with it here.
class Mark {
  constructor(name) { Object.assign(this, { name, attributes: {}, inside: [], dataset: {}, textContent: '', innerHTML: '' }); }
  setAttribute(k, v) { this.attributes[k] = v; }
  append(...more) { this.inside.push(...more); }
  toString() { return `<${this.name}${Object.entries(this.attributes).map(([k, v]) => ` ${k}="${String(v).replaceAll('"', "'")}"`).join('')}>${this.innerHTML}${this.textContent}${this.inside.join('')}</${this.name}>`; }
}
globalThis.document = { createElementNS: (_, name) => new Mark(name), createElement: (name) => new Mark(name) };
const { heights, strip } = await import('../../src/app/strip.js');

const height = heights(round.line, round.begin, round.stop);
const place = (picture, x, y, tall, anchor = 'start') => {   // puts one of the app's numbers somewhere, this tall
  const [, , w, h] = picture.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number), wide = (tall * w) / h;
  return picture.replace('<svg ', `<svg x="${(anchor === 'end' ? x - wide : anchor === 'middle' ? x - wide / 2 : x).toFixed(1)}" y="${y}" width="${wide.toFixed(1)}" height="${tall}" `);
};

// ---- The breathing band, the same shape as ribbon.js
function band({ wide, tall, top, gap, centre, move }) {
  const reach = wide * Math.max(centre, 1 - centre), count = Math.ceil(reach / gap), out = [];
  for (let i = 0; i <= count; i++) {
    const away = i / count, body = Math.exp(-((away * 1.55) ** 2)), long = tall * (0.2 + 0.24 * body), travel = tall * (0.14 + 0.3 * body);
    const xs = (i ? [-1, 1] : [1]).map((side) => wide * centre + side * i * gap).filter((x) => x > -4 && x < wide + 4);
    if (!xs.length) continue;
    const shift = (t) => (travel * (0.5 - height(t - 0.63 * away * away)) * 1.25).toFixed(1);
    out.push(`<path d="${xs.map((x) => `M${x.toFixed(1)} ${(top + tall / 2 - long / 2).toFixed(1)}v${long.toFixed(1)}`).join('')}" stroke-width="${(1.3 + 3.2 * body).toFixed(1)}" ${move(shift)}</path>`);
  }
  return `<g stroke="${INK}">${out.join('')}</g>`;
}

// ---- demo.svg: eighteen seconds of the round, then the recount, on a loop
const PLAY = 18, COUNT = 3.4, HOLD = 1, REST = 0.9, SHOW = 10, ALL = PLAY + SHOW, from = round.stop - PLAY, real = round.breaths.length;
const share = (s) => +Math.max(0, Math.min(1, s / ALL)).toFixed(4);
/** Shows something only between two moments of the loop. */
const during = (a, b) => {
  const [values, times] = a <= 0 ? ['1;0', `0;${share(b)}`] : b >= ALL ? ['0;1', `0;${share(a)}`] : ['0;1;0', `0;${share(a)};${share(b)}`];
  return `<animate attributeName="opacity" calcMode="discrete" values="${values}" keyTimes="${times}" dur="${ALL}s" repeatCount="indefinite"/>`;
};
const show = (what, a, b) => `<g opacity="${a <= 0 ? 1 : 0}">${during(a, b)}${what}</g>`;
const label = (x, y, words, more = '') => `<text x="${x}" y="${y}" font-size="23" font-weight="700" fill="${INK}" ${more}>${words}</text>`;

const RATE = 7, keys = Array.from({ length: PLAY * RATE + 1 }, (_, i) => i / RATE);
const moving = band({ wide: WIDE, tall: 400, top: 150, gap: 13, centre: 0.66, move: (shift) => `transform="translate(0 ${shift(from)})"><animateTransform attributeName="transform" type="translate" values="${keys.map((k) => `0 ${shift(from + k)}`).join(';')};0 ${shift(round.stop)}" keyTimes="${keys.map(share).join(';')};1" dur="${ALL}s" repeatCount="indefinite"/>` });
const voice = round.voice.map(([t, n], i) => [n, t - from, Math.min(PLAY, (round.voice[i + 1]?.[0] ?? round.stop) - from, t - from + 1.35)]).filter(([, , b]) => b > 0)
  .map(([n, a, b]) => show(place(ringing(n), WIDE * 0.66, 170, 330, 'middle'), a, b)).join('');
const tops = round.breaths.map(([, top]) => top - from);
const hidden = tops.map((a, i) => [i + 1, a, Math.min(PLAY, tops[i + 1] ?? PLAY)]).filter(([, , b]) => b > 0).map(([n, a, b]) => show(place(solid(n), WIDE - PAD, 74, 84, 'end'), a, b)).join('');

const breaths = round.breaths.map(([t, top]) => ({ t, top, sure: true }));
const printed = strip(round.line, { n: real, low: real, high: real, breaths }, round.begin, round.stop, { said: round.said, width: WIDE - PAD * 2, voice: round.voice, tall: 150 });
const lost = ((printed.lostFrom - round.begin) / (round.stop - round.begin)) * (WIDE - PAD * 2), t0 = PLAY + 0.5, t1 = t0 + COUNT, t2 = t1 + HOLD, t3 = t2 + REST;
const when = (top) => (top < printed.lostFrom ? t0 + ((top - round.begin) / (printed.lostFrom - round.begin)) * COUNT : t2 + ((top - printed.lostFrom) / (round.stop - printed.lostFrom)) * REST);
const climbing = breaths.map((b, i) => show(place(solid(i + 1), 330, 82, 150), when(b.top), breaths[i + 1] ? when(breaths[i + 1].top) : ALL)).join('');
const sheet = String(printed.inside[0]).replace("width=\"100%\"", `x="${PAD}" y="300" width="${WIDE - PAD * 2}" height="${150 + 100}"`).replace(/^<svg/, '<svg clip-path="url(#print)"');

fs.writeFileSync(at('demo.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDE} ${TALL}" font-family="${FONT}" fill="none" role="img">
<title>Eighteen seconds of a real round. The voice counts wrongly while the camera keeps the real number. Then the recount: you said 15, the camera counted 17.</title>
<rect width="${WIDE}" height="${TALL}" fill="${PAPER}"/>
<g>${during(0, PLAY)}
${moving}
<text fill="${INK}" font-size="56" font-weight="700"><tspan x="${PAD}" y="90">Count the breaths.</tspan><tspan x="${PAD}" y="150">Ignore the voice.</tspan></text>
${label(WIDE - PAD, 54, 'The camera\'s count, hidden from you', 'text-anchor="end"')}
${voice}${hidden}
</g>
<g opacity="0">${during(PLAY, ALL)}
${label(PAD, 62, 'You said')}${label(330, 62, 'The camera counted')}
${place(solid(round.said), PAD, 82, 150)}${climbing}
${show(`<text x="620" y="196" font-size="56" font-weight="700" fill="${INK}">You missed two.</text>`, t3 + 0.2, ALL)}
<clipPath id="print"><rect x="0" y="0" height="260" width="0"><animate attributeName="width" values="0;0;${lost.toFixed(1)};${lost.toFixed(1)};${WIDE};${WIDE}" keyTimes="0;${share(t0)};${share(t1)};${share(t2)};${share(t3)};1" dur="${ALL}s" repeatCount="indefinite"/></rect></clipPath>
${sheet}
</g>
</svg>
`);
console.log('demo.svg', Math.round(fs.statSync(at('demo.svg')).size / 1024), 'KB');

// ---- cover.png, the picture that shows when somebody shares the link, and cover-two.png for the round with two voices
const cover = (wide, tall, [first, second], numbers) => {
  const low = tall < 500 ? 0.03 : 0;   // the shorter one needs the words moved down a little
  const mark = fs.readFileSync(at('../../src/app/mark.svg'), 'utf8').replace(/<svg /, `<svg x="60" y="${tall * (0.075 - low * 0.9)}" width="58" height="51" `);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wide} ${tall}" width="${wide}" height="${tall}" font-family="${FONT}" fill="none"><rect width="${wide}" height="${tall}" fill="${PAPER}"/>
${band({ wide, tall: tall * 0.64, top: tall * 0.4, gap: 11, centre: 0.8, move: (shift) => `transform="translate(0 ${shift(14.6)})">` })}
${mark}<text x="134" y="${tall * (0.075 - low * 0.9) + 37}" font-size="33" font-weight="700" fill="${INK}">Lost count</text>
<text fill="${INK}" font-size="${tall * 0.142}" font-weight="700" letter-spacing="-1"><tspan x="56" y="${tall * (0.34 + low)}">${first}</tspan><tspan x="56" y="${tall * (0.49 + low)}">${second}</tspan></text>
${numbers(wide, tall)}</svg>`;
};
const { openEdge, sleep } = await import('../../test/browser/edge.mjs');
const alone = [['Count the breaths.', 'Ignore the voice.'], (wide, tall) => place(ringing(5), wide - 64, tall * 0.13, tall * 0.76, 'end')];
const halo = (picture) => picture.replace(/(<g fill="none"[^>]*>)(.*)(<\/g>)/, (_, open, lines, shut) => `${open.replace(/stroke="[^"]+"/, `stroke="${PAPER}"`).replace(/stroke-width="[^"]+"/, 'stroke-width="33"')}${lines}${shut}${open}${lines}${shut}`);
const both = [['Two voices.', 'One is lying.'], (wide, tall) => place(halo(solid(7)).replace('<svg ', '<svg overflow="visible" '), wide - 0.31 * wide, tall * 0.17, tall * 0.66, 'end') + place(ringing(9), wide - 56, tall * 0.13, tall * 0.74, 'end')];
for (const [name, wide, tall, words, numbers] of [['cover', 1280, 640, ...alone], ['cover-dev', 1000, 420, ...alone], ['cover-two', 1000, 420, ...both]]) {
  const edge = await openEdge({ width: wide, height: tall, pictures: fileURLToPath(at('.')) });
  await edge.page(`document.documentElement.innerHTML = ${JSON.stringify(`<body style="margin:0;overflow:hidden">${cover(wide, tall, words, numbers)}</body>`)}; 0`);
  await sleep(300);
  await edge.picture(name);
  await edge.close();
  console.log(`${name}.png`);
}
process.exit(0);
