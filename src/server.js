// The small local program behind the window. It serves the page, and passes camera frames to SmartSpectra.
// It only answers this computer. Frames are used once and dropped.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fairTest } from './fair-file.js';
import { createSession } from './presage/session.js';

const SRC = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.dirname(SRC);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.json': 'application/json' };
const LARGEST = 1920 * 1080 * 4;

// The page may load its own files and talk to this program. Nothing else.
const RULES = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; media-src 'self' blob:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

const read = (req) => new Promise((resolve, reject) => {
  const parts = [];
  let size = 0;
  req.on('data', (part) => {
    size += part.length;
    if (size > LARGEST) { reject(new Error('too large')); req.destroy(); } else parts.push(part);
  });
  req.on('end', () => resolve(Buffer.concat(parts)));
  req.on('error', reject);
});

/**
 * check: also save a numbers-only record of each run in logs/, to test the camera against clicks.
 * fair: play the fair test instead of the game. It keeps each round's totals in logs/fair-test.json.
 */
export function createServer({ session, hasKey = true, check = false, fair = false, logs = path.join(ROOT, 'logs') }) {
  const test = fair ? fairTest(path.join(logs, 'fair-test.json')) : null;
  const reply = (res, status, data) => {
    res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify(data));
  };
  const save = (name, data) => {
    fs.mkdirSync(logs, { recursive: true });
    fs.writeFileSync(path.join(logs, `${new Date().toISOString().replace(/[:.]/g, '-')}-${name}.json`), JSON.stringify(data));
  };

  function page(res, pathname) {
    // The app is at /, and the recorded round at /web/, laid out as it is on the public page.
    const wanted = pathname === '/' ? 'src/app/index.html' : pathname === '/web/' ? 'web/index.html' : pathname.replace(/^\/(app|core)\//, '/src/$1/').slice(1);
    if (!/^(src\/(app|core)|web)\/[a-z0-9-]+(\/[a-z0-9-]+)?\.(html|js|css|svg|mp3|json)$|^evidence\/results\.json$/.test(wanted)) return reply(res, 404, { error: 'not found' });
    const file = path.join(ROOT, wanted);
    if (!fs.existsSync(file)) return reply(res, 404, { error: 'not found' });
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)], 'cache-control': 'no-store', 'content-security-policy': RULES, 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' });
    fs.createReadStream(file).pipe(res);
  }

  return http.createServer(async (req, res) => {
    try {
      const host = (req.headers.host ?? '').replace(/:\d+$/, '');
      if (host !== 'localhost' && host !== '127.0.0.1') return reply(res, 403, { error: 'this computer only' });
      const url = new URL(req.url, 'http://localhost');
      const number = (key) => Number(url.searchParams.get(key) ?? 0);

      if (req.method === 'GET') {
        if (url.pathname === '/api/ready') return reply(res, 200, { hasKey, check, fair: test?.state() ?? null });
        return page(res, url.pathname);
      }
      // Another site open in the same browser must not be able to use the camera session.
      const origin = req.headers.origin;
      if (req.method !== 'POST' || (origin && new URL(origin).host !== req.headers.host)) return reply(res, 403, { error: 'not allowed' });

      if (url.pathname === '/api/frame') {
        session.frame(await read(req), number('w'), number('h'), number('t'), url.searchParams.get('f') ?? 'nv12');
        return reply(res, 200, session.view(number('line'), number('codes')));
      }
      if (url.pathname === '/api/start' || url.pathname === '/api/stop') {
        const ended = session.record();
        if (check && ended.frames) save('session', ended);   // how each connection ended
        if (url.pathname === '/api/start') return reply(res, 200, await session.start());
        return reply(res, 200, await session.stop());
      }
      if (url.pathname === '/api/fair' && test) return reply(res, 200, test.add(JSON.parse((await read(req)).toString('utf8'))));
      if (url.pathname === '/api/note' && check) {
        const note = JSON.parse((await read(req)).toString('utf8'));
        save('round', { ...note, session: session.record() });
        return reply(res, 200, { ok: true });
      }
      return reply(res, 404, { error: 'not found' });
    } catch {
      if (!res.headersSent) reply(res, 500, { error: 'something went wrong' });
      else res.destroy();
    }
  });
}

/** Opens a window with no tabs or address bar in Edge or Chrome. Falls back to the usual browser. */
function openWindow(url) {
  const [command, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', 'msedge', `--app=${url}`]]
    : process.platform === 'darwin' ? ['open', ['-a', 'Google Chrome', url]] : ['xdg-open', [url]];
  spawn(command, args, { stdio: 'ignore' }).on('error', () => {});
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const env = path.join(ROOT, '.env');
  if (fs.existsSync(env)) process.loadEnvFile(env);
  const apiKey = process.env.SMARTSPECTRA_API_KEY;
  const check = process.argv.includes('--check');
  const fair = process.argv.includes('--fair');
  const web = process.argv.includes('--web');   // open the recorded round, which needs no key and no camera
  const port = Number(process.argv.find((a) => a.startsWith('--port='))?.slice(7) ?? process.env.PORT ?? 4180);
  const server = createServer({ session: createSession({ apiKey }), hasKey: Boolean(apiKey), check, fair });
  server.on('error', (e) => { console.log(e.code === 'EADDRINUSE' ? 'Lost count is already running. Use that window, or close it first.' : `It didn't start: ${e.code}`); process.exit(1); });
  server.listen(port, '127.0.0.1', () => {
    const url = `http://localhost:${port}/${web ? 'web/' : ''}`;
    console.log(`Lost count is running at ${url}\nUse Edge or Chrome. Keep this window open, and close it when you're done.${check ? '\nCheck run: numbers from each round are saved in logs/. No pictures.' : ''}${fair ? '\nFair test: only the totals of each round are saved, in logs/fair-test.json. You can stop and carry on later.' : ''}${apiKey ? '' : '\nThere is no key in .env yet, so the camera rounds won\'t work.'}`);
    if (process.argv.includes('--open')) openWindow(url);
  });
}
