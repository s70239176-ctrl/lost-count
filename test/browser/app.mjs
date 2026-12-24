// Plays the whole app in a hidden Edge window, with a made-up camera and a made-up SmartSpectra. No internet, no key, no webcam.
//   node test/browser/app.mjs play   two rounds with a slow, dim webcam: is the count right, does the voice lie, is the webcam put back?
//   node test/browser/app.mjs left   the last window closed before it could put the webcam back: does the next one do it?
//   node test/browser/app.mjs drop   the connection drops mid-round: is the round void, does it recover, and do you keep the rounds you held?
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pickLength, ROUNDS } from '../../src/core/round.js';
import { rng } from '../../src/core/voice.js';
import { createSession } from '../../src/presage/session.js';
import { createServer } from '../../src/server.js';
import { openEdge, sleep } from './edge.mjs';

const [scenario = 'play', pictures] = process.argv.slice(2);   // give a folder to save screenshots of the screens that don't show the camera
const EVERY = 2.4;   // seconds between made-up breaths

// ---- A made-up SmartSpectra, breathing on the clock of the frames it is given
let connections = 0, failWith = 0, newest = 0;
const bump = (since) => (since < 1 ? (1 - Math.cos(Math.PI * since)) / 2 : since < 2.2 ? (1 + Math.cos((Math.PI * (since - 1)) / 1.2)) / 2 : 0);
class SmartSpectraSDK {
  constructor() { this.on_ = {}; this.count = 0; connections++; }
  on(event, use) { this.on_[event] = use; }
  useCustomInput() {}
  start() {}
  sendFrame(pixels, w, h, stride, format, t) {
    newest = t / 1e6;
    if (!this.count++) { this.on_.processingStatus(3); this.on_.validationStatus(0, t); }
    if (failWith) { const code = failWith; failWith = 0; this.on_.error(code); return false; }
    if (this.count > 20 && this.count % 2) this.on_.metrics([{ timestamp: t - 300_000, value: bump((newest - 0.3) % EVERY) + 0.03 * Math.sin(newest * 9) }]);
    return true;
  }
  async stopAsync() {}
  async destroy() {}
}
const sdk = { SmartSpectraSDK, MetricType: { CHEST_BREATHING: 7 }, PixelFormat: { kRGBA: 2, kNV12: 4 }, ProcessingStatus: { kRunning: 3 }, ValidationCode: { kOk: 0 }, SmartSpectraErrorCode: { kNetworkError: 5 }, decodeMetrics: (r) => ({ breathing: { upperTrace: r } }) };
const breathsIn = (from, to) => { let n = 0; for (let k = Math.floor(from / EVERY) - 1; k * EVERY < to; k++) if (k * EVERY + 0.5 >= from && k * EVERY + 0.5 < to) n++; return n; };

// ---- A made-up webcam that is slow and dim until its shutter is held, like a cheap one in a dim room
const webcam = (slow, left) => `
  const first = Date.now; Date.now = () => { Date.now = first; return ${seedFor(8, 13)}; };
  window.webcam = ${left} ? { exposureMode: 'manual', brightness: 64, contrast: 100, asked: [] } : { exposureMode: 'continuous', brightness: 0, contrast: 43, asked: [] };
  if (${left} && location.protocol === 'http:') localStorage.setItem('camera-before', '{"brightness":0,"contrast":43}');
  navigator.mediaDevices.getUserMedia = async () => {
    const track = new MediaStreamTrackGenerator({ kind: 'video' }), out = track.writable.getWriter(), cam = window.webcam, w = 160, h = 120;
    let last = 0;
    setInterval(() => {
      const now = performance.now(), fast = !${slow} || cam.exposureMode === 'manual';
      if (now - last < (fast ? 30 : 95)) return;
      last = now;
      const pixels = new Uint8Array(w * h * 1.5).fill(128), base = fast && ${slow} ? 14 + cam.brightness : 100;
      for (let i = 0; i < w * h; i++) pixels[i] = Math.max(0, Math.min(255, base + ((i % w) - w / 2) * cam.contrast / 200));
      const frame = new VideoFrame(pixels, { format: 'I420', codedWidth: w, codedHeight: h, timestamp: Math.round(now * 1000) });
      if (track.readyState === 'live') out.write(frame).catch(() => frame.close()); else frame.close();
    }, 8);
    track.getSettings = () => ({ brightness: cam.brightness, contrast: cam.contrast, exposureMode: cam.exposureMode });
    track.getCapabilities = () => (${slow} ? { exposureMode: ['continuous', 'manual'], exposureTime: { min: 1, max: 5000 }, brightness: { min: -64, max: 64 }, contrast: { min: 0, max: 100 } } : {});
    track.applyConstraints = async ({ advanced: [s] }) => { cam.asked.push(s); Object.assign(cam, s); };
    return new MediaStream([track]);
  };`;
/** The page picks its lengths from the time. This finds a time that gives short ones. */
function seedFor(...lengths) {
  for (let seed = 1; ; seed++) { const rand = rng(seed); if (lengths.every((n, i) => pickLength(ROUNDS[i], rand) === n)) return seed; }
}

// ---- Start everything
const logs = fs.mkdtempSync(path.join(os.tmpdir(), 'lost-count-logs-'));
const session = createSession({ apiKey: 'made-up', load: async () => sdk });
const server = createServer({ session, check: true, logs });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const { page, send, text, click, picture, problems, close, go, until: reach } = await openEdge({ height: Number(process.env.HEIGHT ?? 768), before: webcam(scenario !== 'drop', scenario === 'left'), pictures });
await go(`http://localhost:${server.address().port}`);
await picture('consent');

const began = Date.now(), log = (...words) => console.log(`${((Date.now() - began) / 1000).toFixed(0).padStart(3)} s `, ...words);
/** Waits for a screen, and gives the time on the camera's clock. */
const until = async (screen, seconds) => { await reach(screen, seconds); log(screen); return newest; };
/** Plays one round and answers off by this many. */
async function playRound(off) {
  await until('ready', 40);
  await picture(`ready-${notes().length + 1}`);
  if (notes().length) await page("document.getElementById('seen').checked = true");
  await click('start');
  if (!notes().length) sleep(12_000).then(() => picture('settle'));
  const from = await until('count', 45);
  for (let i = 0; i < 3; i++) for (const type of ['mousePressed', 'mouseReleased']) { await send('Input.dispatchMouseEvent', { type, x: 600, y: 300, button: 'left', clickCount: 1 }); await sleep(150); }
  if (pictures) for (let i = 0; i < 60 && notes().length; i++) { await sleep(100); if (await page("document.getElementById('spoken').innerHTML.length > 10")) { await page("document.getElementById('checkNote').hidden = true"); await picture('count'); break; } }   // the note only shows in check runs
  const to = await until('ask', 60);
  const real = breathsIn(from, to);
  await page(`document.getElementById('said').value = '${real + off}'; document.getElementById('said').oninput()`);
  await picture('ask');
  await page(`document.getElementById('answer').requestSubmit()`);
  await until('verdict', 10);
  log(`really ${real}:`, await text('verdictTitle'), await text('verdictNote'));
  await sleep(300);
  const { clicks, beginAt, stopAt } = notes().at(-1);
  assert.equal(clicks.length, 3, 'a check run saves every click');
  assert.ok(clicks.every((t) => t >= beginAt && t < stopAt));
  return real;
}
/** Waits for the recount to finish. */
async function printed() { for (let i = 0; i < 80 && await page("document.getElementById('verdict').classList.contains('printing')"); i++) await sleep(100); }
function notes() { return fs.readdirSync(logs).filter((f) => f.includes('round')).sort().map((f) => JSON.parse(fs.readFileSync(path.join(logs, f), 'utf8'))); }

let failed = null;
try {
  while (await page("document.getElementById('open').disabled")) await sleep(50);
  await click('open');
  if (scenario === 'play') {
    const first = await playRound(0);
    assert.equal(first, 8);
    assert.equal(await text('verdictTitle'), 'You said 8. So did the camera.');
    const held = await page('({ ...webcam, asked: webcam.asked.length })');
    log('webcam while playing:', JSON.stringify(held));
    assert.equal(held.exposureMode, 'manual');
    await click('next');
    const second = await playRound(-2);
    assert.equal(second, 13);
    assert.equal(await text('verdictTitle'), 'You said 11. It was 13.');
    assert.equal(await page("document.querySelectorAll('#strip .number').length"), 13);
    assert.equal(await page("document.querySelectorAll('#strip .breath.over').length"), 2);
    await printed();
    assert.equal(await page("document.getElementById('scoreCamera').dataset.shown"), 'solid 13');
    await picture('verdict');
    // One change a round: strike out a breath, then take it back
    await page("document.querySelector('[data-breath=\"12\"]').dispatchEvent(new MouseEvent('click', { bubbles: true }))");
    assert.deepEqual([await text('verdictTitle'), await text('next'), await page("document.querySelectorAll('#strip .number').length")], ['You said 11. It was 12.', 'Same length again', 12]);
    await picture('change');
    await page("document.querySelector('#challenge button').click()");
    assert.deepEqual([await text('verdictTitle'), await text('next')], ['You said 11. It was 13.', 'See your rounds']);
    const [, { spoken, camera }] = notes();
    log(`the voice said ${spoken.map((s) => s.n).join(' ')}`);
    assert.ok(spoken.length >= 4, 'the voice spoke');
    assert.ok(camera.fps >= 25, `kept ${camera.fps} frames a second`);
    await click('next');
    await until('over', 3);
    assert.equal(await text('overTitle'), 'The longest round you held: 8 breaths.');
    await picture('over');
    await click('finish');
    await until('consent', 5);
    const after = await page("({ ...webcam, asked: 0, kept: localStorage.getItem('camera-before') })");
    assert.deepEqual([after.exposureMode, after.brightness, after.contrast, after.kept], ['continuous', 0, 43, null]);
    log('webcam put back');
  } else if (scenario === 'left') {
    await until('place', 5);
    await sleep(1500);
    const { asked, exposureMode, brightness, contrast } = await page('webcam');
    assert.deepEqual(asked[0], { exposureMode: 'continuous', brightness: 0, contrast: 43 });
    assert.deepEqual([exposureMode, brightness, contrast], ['continuous', 0, 43]);
    log('webcam put back from last time');
    await sleep(9000);
    await picture('place');
  } else {
    await until('ready', 40);
    await click('start');
    await until('count', 45);
    await sleep(4000);
    failWith = 5;
    await until('verdict', 5);
    log(await text('verdictTitle'), await text('verdictNote'));
    assert.equal(await page("document.getElementById('replay').hidden"), true);
    await sleep(3000);
    assert.equal(connections, 2);
    await click('next');
    assert.equal(await playRound(0), 8);   // the same length again
    assert.equal(await text('verdictTitle'), 'You said 8. So did the camera.');
    failWith = 99;   // an error it can't reconnect from, straight after a round you held
    await until('trouble', 5);
    await click('retry');
    await until('ready', 40);
    assert.equal(await text('roundName'), 'Round 2');   // the round you held still counts
    assert.equal(await page('document.activeElement.id'), 'start');   // so Enter starts it
  }
  assert.deepEqual(problems, []);
} catch (e) { failed = e; }

await session.stop();
await close();
server.close();
server.closeAllConnections();
fs.rmSync(logs, { recursive: true, force: true });
console.log(failed ? `FAILED ${scenario}: ${failed.message}${problems.length ? `\n${problems.join('\n')}` : ''}` : `passed: ${scenario}`);
process.exit(failed ? 1 : 0);
