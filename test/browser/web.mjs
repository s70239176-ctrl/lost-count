// Plays the web page in a hidden Edge window, with no internet.   node test/browser/web.mjs [width] [height] [pictures folder]
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openEdge, sleep } from './edge.mjs';

const [width = 1366, height = 768, pictures] = process.argv.slice(2).map((a, i) => (i < 2 ? Number(a) : a));
const phone = width < 600;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };

const server = http.createServer((req, res) => {
  const wanted = req.url === '/web/' ? 'web/index.html' : req.url.slice(1);
  if (!/^(web|src)\/[\w/-]+\.\w+$/.test(wanted) || !fs.existsSync(path.join(ROOT, wanted))) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(wanted)] });
  fs.createReadStream(path.join(ROOT, wanted)).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const { page, text, click, until, picture: take, problems, asked, close, go } = await openEdge({ width, height, pictures });
const picture = (name) => take(`web-${phone ? 'phone' : 'laptop'}-${name}`);

let failed = null;
try {
  await go(`http://localhost:${server.address().port}/web/`);
  assert.equal(await page("document.getElementById('loud').disabled"), false);
  await picture('intro');
  const wide = () => page('document.documentElement.scrollWidth <= innerWidth');
  assert.ok(await wide(), 'nothing runs off the side');

  // The phone goes without sound and misses two. The desktop hears the voice and gets it right.
  await click(phone ? 'quiet' : 'loud');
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
  await click('again');
  await until('play', 2);

  assert.equal(await page('localStorage.length + sessionStorage.length + document.cookie.length'), 0);
  assert.deepEqual(asked.filter((u) => !u.startsWith('data:') && new URL(u).hostname !== 'localhost'), []);
  assert.deepEqual(problems, []);
} catch (e) { failed = e; }

await close();
server.close();
server.closeAllConnections();
console.log(failed ? `FAILED web ${width}: ${failed.message}\n${problems.join('\n')}` : `passed: web ${width}`);
process.exit(failed ? 1 : 0);
