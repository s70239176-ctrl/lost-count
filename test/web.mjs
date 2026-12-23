// Plays the web page in a hidden Edge window, with no internet.   node test/web.mjs [width] [height] [pictures folder]
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [width = 1366, height = 768, pictures] = process.argv.slice(2).map((a, i) => (i < 2 ? Number(a) : a));
const phone = width < 600;
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const EDGE = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', '/usr/bin/microsoft-edge', '/usr/bin/google-chrome'].find((p) => fs.existsSync(p));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const server = http.createServer((req, res) => {
  const wanted = req.url === '/web/' ? 'web/index.html' : req.url.slice(1);
  if (!/^(web|src)\/[\w/-]+\.\w+$/.test(wanted) || !fs.existsSync(path.join(ROOT, wanted))) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(wanted)] });
  fs.createReadStream(path.join(ROOT, wanted)).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lost-count-test-'));
const edge = spawn(EDGE, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run', '--mute-audio', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const address = await new Promise((resolve, reject) => { let text = ''; edge.stderr.on('data', (d) => { text += d; const m = /ws:\/\/\S+/.exec(text); if (m) resolve(m[0]); }); setTimeout(() => reject(new Error('Edge did not start')), 30000); });
const socket = new WebSocket(address);
await new Promise((r) => { socket.onopen = r; });
let id = 0, tab;
const waiting = new Map(), problems = [], asked = [];
socket.onmessage = ({ data }) => {
  const m = JSON.parse(data);
  if (m.id) { waiting.get(m.id)(m); waiting.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') problems.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') problems.push(m.params.entry.text);
  if (m.method === 'Network.requestWillBeSent') asked.push(m.params.request.url);
};
const send = (method, params = {}) => new Promise((r) => { waiting.set(++id, r); socket.send(JSON.stringify({ id, method, params, sessionId: tab })); });
const page = async (expression) => { const { result } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }); if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description); return result.result.value; };
const text = (name) => page(`document.getElementById('${name}').textContent`);
const picture = async (name) => { if (pictures) fs.writeFileSync(path.join(pictures, `web-${width}-${name}.png`), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64')); };
const stage = () => page("[...document.querySelectorAll('main > section')].find((s) => !s.hidden).id");
const until = async (name, seconds) => { for (const end = Date.now() + seconds * 1000; Date.now() < end; await sleep(60)) if (await stage() === name) return Date.now(); throw new Error(`waited ${seconds} s for "${name}", still on "${await stage()}"`); };

let failed = null;
try {
  const { result: { targetId } } = await send('Target.createTarget', { url: 'about:blank' });
  tab = (await send('Target.attachToTarget', { targetId, flatten: true })).result.sessionId;
  for (const part of ['Page', 'Runtime', 'Log', 'Network']) await send(`${part}.enable`);
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: phone });
  await send('Page.navigate', { url: `http://localhost:${server.address().port}/web/` });
  await sleep(1500);
  assert.equal(await page("document.getElementById('loud').disabled"), false);
  await picture('intro');
  const wide = () => page('document.documentElement.scrollWidth <= innerWidth');
  assert.ok(await wide(), 'nothing runs off the side');

  // The phone goes without sound and misses two. The desktop hears the voice and gets it right.
  await page(`document.getElementById('${phone ? 'quiet' : 'loud'}').click()`);
  const start = await until('play', 2), levels = [], numbers = [];
  for (let i = 0; i < 36; i++) { await sleep(250); levels.push(parseFloat((await page("document.getElementById('level').style.transform")).slice(11))); const n = await text('spoken'); if (n && numbers.at(-1) !== n) numbers.push(n); if (i === 30) await picture('play'); }
  assert.ok(Math.max(...levels) - Math.min(...levels) > 45, 'the level moves');
  assert.equal(numbers.length > 1, phone, 'numbers show on screen only without sound');
  const end = await until('ask', 60);
  assert.ok(Math.abs((end - start) / 1000 - 50.4) < 1.5, `the round took ${(end - start) / 1000} s`);
  await picture('ask');
  const reply = async (n) => page(`document.getElementById('said').value = '${n}'; document.querySelector('#answer button').click()`);
  await reply('many');
  assert.equal(await text('saidNote'), 'Type a number, like 9.');
  await reply(phone ? 15 : 17);
  await until('verdict', 2);
  await sleep(1300);
  await picture('verdict');
  assert.equal(await text('title'), phone ? 'You said 15. It was 17.' : 'You said 17. So did the camera.');
  assert.equal(await text('note'), phone ? 'You missed two. So did the person breathing.' : 'You kept count. The person breathing said 15.');
  assert.equal(await page("document.querySelectorAll('.strip .dot').length"), 17);
  assert.equal(await page("document.querySelectorAll('.strip .number.over').length"), phone ? 2 : 0);
  assert.ok(await wide(), 'nothing runs off the side');
  await page("document.getElementById('again').click()");
  await until('play', 2);

  assert.equal(await page('localStorage.length + sessionStorage.length + document.cookie.length'), 0);
  assert.deepEqual(asked.filter((u) => !u.startsWith('data:') && new URL(u).hostname !== 'localhost'), []);
  assert.deepEqual(problems, []);
} catch (e) { failed = e; }

const gone = new Promise((r) => { edge.once('exit', r); setTimeout(r, 8000); });
tab = undefined;
send('Browser.close');
await gone;
server.close();
server.closeAllConnections();
try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 400 }); } catch { /* Edge was slow to let go of its folder */ }
console.log(failed ? `FAILED web ${width}: ${failed.message}\n${problems.join('\n')}` : `passed: web ${width}`);
process.exit(failed ? 1 : 0);
