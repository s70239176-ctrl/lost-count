// Draws demo.svg, the moving picture in the README, from the one real round in web/round.json.
//   node docs/images/make-demo.js
import fs from 'node:fs';
import { heights, path } from '../../src/app/strip.js';

const round = JSON.parse(fs.readFileSync(new URL('../../web/round.json', import.meta.url)));
const PLAY = 18, SHOW = 9, ALL = PLAY + SHOW;      // seconds of the round, then of the result, on a loop
const from = round.stop - PLAY;
const height = heights(round.line, round.begin, round.stop);
const INK = '#15181b', SOFT = '#59616a', RULE = '#cfd4d9', SIGNAL = '#b3201b', LIT = '#fbe6e2';

const share = (seconds) => Math.max(0, Math.min(1, seconds / ALL)).toFixed(4);
/** Shows something only between two moments of the loop. */
const during = (a, b) => (a <= 0
  ? `<animate attributeName="opacity" calcMode="discrete" values="1;0" keyTimes="0;${share(b)}" dur="${ALL}s" repeatCount="indefinite"/>`
  : b >= ALL
    ? `<animate attributeName="opacity" calcMode="discrete" values="0;1" keyTimes="0;${share(a)}" dur="${ALL}s" repeatCount="indefinite"/>`
    : `<animate attributeName="opacity" calcMode="discrete" values="0;1;0" keyTimes="0;${share(a)};${share(b)}" dur="${ALL}s" repeatCount="indefinite"/>`);
const big = (x, n, a, b, colour) => `<text x="${x}" y="262" class="big" fill="${colour}" opacity="${a <= 0 ? 1 : 0}">${n}${during(a, b)}</text>`;

// ---- While the round plays: the breathing through a slit, the voice's number, and the real one
const steps = PLAY * 10;
const moves = Array.from({ length: steps + 1 }, (_, i) => `0 ${((1 - height(from + i / 10)) * 226 + 8).toFixed(1)}`);
const times = Array.from({ length: steps + 1 }, (_, i) => share(i / 10));
const slit = `<g transform="translate(78 100)"><clipPath id="slit"><rect width="96" height="250"/></clipPath>
<g clip-path="url(#slit)"><g transform="translate(${moves[0]})"><rect width="96" height="260" fill="#e4e7ea"/><rect width="96" height="5" fill="${INK}"/>
<animateTransform attributeName="transform" type="translate" values="${moves.join(';')};${moves.at(-1)}" keyTimes="${times.join(';')};1" dur="${ALL}s" repeatCount="indefinite"/></g></g>
<path d="M0 0V250M96 0V250" stroke="${INK}" stroke-width="2"/></g>`;
const voice = round.voice.map(([t, n], i) => [t - from, Math.min(PLAY, (round.voice[i + 1]?.[0] ?? round.stop) - from, t - from + 1.9), n]).filter(([, b]) => b > 0).map(([a, b, n]) => big(420, n, a, b, INK)).join('');
const tops = round.breaths.map(([, top]) => top - from);
const real = tops.map((a, i) => [a, Math.min(PLAY, tops[i + 1] ?? PLAY), i + 1]).filter(([, b]) => b > 0).map(([a, b, n]) => big(740, n, a, b, SIGNAL)).join('');

// ---- Then the whole strip, with the breaths after the player's number marked
const W = 840, H = 130, TOP = 46, x = (t) => ((t - round.begin) / (round.stop - round.begin)) * W;
const edge = x((round.breaths[round.said - 1][1] + round.breaths[round.said][0]) / 2);
const marks = round.breaths.map(([, top], i) => {
  const over = i >= round.said, at = x(top).toFixed(1);
  return `<path d="M${at} ${TOP - 8}V${TOP + H}" stroke="${over ? SIGNAL : RULE}"/><circle cx="${at}" cy="${(TOP + H - height(top) * H).toFixed(1)}" r="4.5" fill="${over ? SIGNAL : INK}"/><text x="${at}" y="${TOP - 15}" text-anchor="middle" font-weight="600" font-size="${over ? 24 : 18}" fill="${over ? SIGNAL : INK}">${i + 1}</text>`;
}).join('');
const strip = `<g transform="translate(60 178)"><clipPath id="open"><rect y="-10" width="${W}" height="240"><animate attributeName="width" values="0;0;${W};${W}" keyTimes="0;${share(PLAY + 0.4)};${share(PLAY + 1.8)};1" dur="${ALL}s" repeatCount="indefinite"/></rect></clipPath>
<g clip-path="url(#open)"><rect x="${edge.toFixed(1)}" width="${(W - edge).toFixed(1)}" height="${TOP + H}" fill="${LIT}"/>${marks}<path d="${path(height, round.begin, round.stop, W, H)}" transform="translate(0 ${TOP})" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/><path d="M0 ${TOP + H}H${W}" stroke="${INK}"/></g></g>`;

fs.writeFileSync(new URL('demo.svg', import.meta.url), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 440" font-family="'Segoe UI', system-ui, -apple-system, 'Helvetica Neue', Arial, sans-serif" role="img">
<title>Eighteen seconds of a real round. The voice counts wrongly while the camera keeps the real number. Then: You said 15. It was 17.</title>
<style>.big{font-size:132px;font-weight:600;text-anchor:middle}.label{font-size:19px;fill:${SOFT};text-anchor:middle}</style>
<rect x=".5" y=".5" width="959" height="439" fill="#fff" stroke="${RULE}"/>
<g>${during(0, PLAY)}
<text x="126" y="62" class="label">One person breathing</text><text x="420" y="62" class="label">The voice says</text><text x="740" y="62" class="label">The camera's count</text>
${slit}${voice}${real}
<text x="740" y="338" class="label">Hidden from the player</text>
</g>
<g opacity="0">${during(PLAY, ALL)}
<text x="60" y="92" font-size="44" font-weight="600" fill="${INK}">You said ${round.said}. It was ${round.breaths.length}.</text><text x="60" y="132" font-size="22" fill="${INK}">You missed two.</text>
${strip}
</g>
</svg>
`);
console.log('demo.svg', Math.round(fs.statSync(new URL('demo.svg', import.meta.url)).size / 1024), 'KB');
