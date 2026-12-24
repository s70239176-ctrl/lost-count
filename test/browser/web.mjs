// Plays the web page in a hidden Edge window, with no internet.
//   node test/browser/web.mjs [first|two|link] [width] [height] [pictures folder]
//   first: the whole recorded round, to its verdict.   two: two voices, one honest.   link: a round that came inside a link, and one cut short
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { heights } from '../../src/app/strip.js';
import { pack } from '../../src/core/link.js';
import { openEdge, sleep } from './edge.mjs';

const [scenario = 'first', wideness = '1366', tallness = '768', pictures] = process.argv.slice(2), width = Number(wideness), height = Number(tallness);
const phone = width < 600;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };

const server = http.createServer((req, res) => {
  const wanted = req.url === '/web/' ? 'web/index.html' : req.url.slice(1);
  if (!/^(web|src|evidence)\/[\w/-]+\.\w+$/.test(wanted) || !fs.existsSync(path.join(ROOT, wanted))) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(wanted)] });
  fs.createReadStream(path.join(ROOT, wanted)).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const { page, text, click, until, picture: take, problems, asked, close, go } = await openEdge({ width, height, pictures });
const picture = (name) => take(`web-${phone ? 'phone' : 'laptop'}-${name}`);

const wide = () => page(`Math.max(document.documentElement.scrollWidth, innerWidth) <= ${width}`);
const reply = async (n) => page(`document.getElementById('said').value = '${n}'; document.querySelector('#answer button').click()`);
const printed = async () => { for (let i = 0; i < 100 && await page("document.getElementById('verdict').classList.contains('printing')"); i++) await sleep(100); };
/** Opens the page with this after the #, and waits until it can be played. */
async function open(hash = '') {
  await go('about:blank');
  await go(`http://localhost:${server.address().port}/web/${hash}`);
  for (let i = 0; i < 100 && await page("document.getElementById('loud').disabled && document.getElementById('trouble').hidden"); i++) await sleep(100);
}

async function first() {
  await open();
  await picture('intro');
  assert.ok(await wide(), 'nothing runs off the side');

  await page("window.tones = 0; const make = AudioContext.prototype.createOscillator; AudioContext.prototype.createOscillator = function () { tones++; return make.call(this); }; 0");
  // The phone goes without sound and misses two. The desktop hears the voice and gets it right.
  await click(phone ? 'quiet' : 'loud');
  const start = await until('play', 2), tops = [], numbers = [];
  const top = "(() => { const c = document.getElementById('band'), d = c.getContext('2d').getImageData(Math.round(c.width / 2), 0, 1, c.height).data; for (let y = 0; y < c.height; y++) if (d[y * 4 + 3] > 200) return y / c.height * 100; })()";
  for (let i = 0; i < 36; i++) { await sleep(250); tops.push(await page(top)); const n = await page("document.getElementById('spoken').dataset.shown"); if (n?.startsWith('ringing') && n !== 'ringing null' && numbers.at(-1) !== n) numbers.push(n); if (numbers.length === 2 && i > 20) await picture('play'); }
  assert.ok(Math.max(...tops) - Math.min(...tops) > 15, 'the band moves');
  assert.ok(numbers.length > 1, 'the voice\'s numbers show on screen');
  const end = await until('ask', 60);
  assert.ok(Math.abs((end - start) / 1000 - 50.4) < 1.5, `the round took ${(end - start) / 1000} s`);
  assert.equal(await page('tones > 0'), !phone, 'tones play with sound on, and never with it off');
  await picture('ask');
  await reply('many');
  assert.equal(await text('saidNote'), 'Type a number, like 9.');
  // The recount: the page notes each number itself, so a slow computer can't hide one from the test
  await page("window.climbed = []; new MutationObserver(() => climbed.push(document.getElementById('scoreCamera').dataset.shown)).observe(document.getElementById('scoreCamera'), { attributes: true, attributeFilter: ['data-shown'] }); 0");
  await reply(phone ? 15 : 17);
  await until('verdict', 2);
  await sleep(1800);
  await picture('recount');
  await printed();
  const climbed = (await page('climbed')).map((n) => Number(n.split(' ')[1]));
  assert.ok(climbed.length > 6 && climbed.at(-1) === 17 && climbed.every((n, i) => !i || n > climbed[i - 1]), `it showed ${climbed.join(', ')}`);
  assert.equal(await page("document.getElementById('scoreCamera').dataset.shown"), 'solid 17');
  await picture('verdict');
  assert.equal(await text('title'), phone ? 'You said 15. It was 17.' : 'You said 17. So did the camera.');
  assert.equal(await text('note'), phone ? 'You missed two. So did the person breathing.' : 'You kept count. The person breathing said 15.');
  assert.equal(await page("document.querySelectorAll('#strip .number').length"), 17);
  assert.equal(await page("document.querySelectorAll('#strip .breath.over').length"), phone ? 2 : 0);
  assert.ok(await wide(), 'nothing runs off the side');
  assert.equal(await page("document.querySelectorAll('#chart circle').length"), 42);   // 21 rounds, a dot and its ring each
  assert.equal(await text('again'), 'Now two voices, one honest');
  await click('again');
  await until('play', 2);
}

/** Two voices: one gives the real count, and you say which. */
async function two() {
  await open('#two');
  await picture('intro-two');
  await click(phone ? 'quiet' : 'loud');
  await until('play', 2);
  const both = [];
  for (let i = 0; i < 400 && !await page("document.getElementById('ask').hidden === false"); i++) {
    const n = await page("document.getElementById('spoken').dataset.who + ' ' + document.getElementById('spoken').dataset.shown");
    if (/ringing \d/.test(n) && both.at(-1) !== n) both.push(n);
    if (both.length === 5 && i % 3 === 0) { await picture('two'); both.push('pictured'); }
    await sleep(150);
  }
  const heard = both.filter((n) => n !== 'pictured');
  assert.ok(heard.some((n) => n.startsWith('high')) && heard.some((n) => n.startsWith('low')), heard.join(', '));
  await until('ask', 60);
  await reply(12);
  await until('which', 2);
  assert.equal(await page("[...document.querySelectorAll('#which button span:first-child')].map((s) => s.textContent).join()"), phone ? 'The left,The right' : 'The higher voice,The deeper voice');
  await picture('which');
  assert.ok(await wide(), 'nothing runs off the side');
  await page(`document.querySelector('#which [data-who="${phone ? 'high' : 'low'}"]').click()`);
  await until('verdict', 2);
  await printed();
  await picture('verdict-two');
  const [high, low] = await page("['scoreHigh', 'scoreLow'].map((id) => document.getElementById(id).dataset.shown)");
  const honest = high === 'solid 0' ? 'high' : 'low';
  assert.match(honest === 'high' ? low : high, /^ringing [123]$/);
  assert.equal(honest === 'high' ? high : low, 'solid 0');
  assert.match(await text('note'), honest === (phone ? 'high' : 'low') ? /You believed the honest voice\.$/ : /You believed the wrong voice\.$/);
  const inks = await page(`[...document.querySelectorAll('#strip .voice')].map((g) => (g.classList.contains('${honest}') ? 'honest ' : 'liar ') + g.getAttribute('fill'))`);
  assert.deepEqual([...new Set(inks)].sort(), ['honest #101418', 'liar #d42a14']);
  assert.ok(await wide(), 'nothing runs off the side');
}

/** A round that came inside a link, and one that lost its end. */
async function link() {
  const round = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/round.json'), 'utf8'));
  const sent = pack({ height: heights(round.line, round.begin, round.stop), from: round.begin, to: round.stop, said: 15, counted: { low: 17, high: 17, breaths: round.breaths.map(([t, top]) => ({ t, top, sure: true })) } });
  await open(`#r=${sent}`);
  assert.equal(await page("document.getElementById('headline').textContent"), 'Count my breaths.Ignore the voice.');
  assert.match(await text('lead'), /^Someone sent you 47 seconds of their breathing\./);
  await picture('link');
  await click('quiet');
  await until('play', 2);
  await open(`#r=${sent.slice(0, -9)}`);
  assert.equal(await page("document.getElementById('troubleTitle').textContent"), 'This link isn\'t complete.');
  await picture('link-cut');
  assert.ok(asked.every((u) => !u.includes(sent.slice(0, 40)) || u.includes('#r=')), 'the round is only ever after the #');
}

let failed = null;
try {
  await { first, two, link }[scenario]();
  assert.equal(await page('localStorage.length + sessionStorage.length + document.cookie.length'), 0);
  assert.deepEqual(asked.filter((u) => !u.startsWith('data:') && new URL(u).hostname !== 'localhost'), []);
  assert.deepEqual(problems, []);
} catch (e) { failed = e; }

await close();
server.close();
server.closeAllConnections();
console.log(failed ? `FAILED ${scenario} ${width}: ${failed.message}\n${problems.join('\n')}` : `passed: ${scenario} ${width}`);
process.exit(failed ? 1 : 0);
