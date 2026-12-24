// A hidden Edge or Chrome window for the browser tests, with nothing to install.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PLACES = [
  process.env.BROWSER,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/microsoft-edge',
  '/usr/bin/google-chrome',
];

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Opens a hidden window. before: a script to run before the page's own. pictures: a folder for screenshots, or nothing.
 * problems and asked collect every page error and every address the page asked for.
 */
export async function openEdge({ width = 1366, height = 768, before, pictures } = {}) {
  const browser = PLACES.find((p) => p && fs.existsSync(p));
  if (!browser) throw new Error('This test needs Edge or Chrome. Set BROWSER to its path if it is somewhere unusual.');
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'lost-count-test-'));
  const child = spawn(browser, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--mute-audio', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const address = await new Promise((resolve, reject) => {
    let text = '';
    child.stderr.on('data', (d) => { text += d; const m = /ws:\/\/\S+/.exec(text); if (m) resolve(m[0]); });
    setTimeout(() => reject(new Error('the browser did not start')), 30_000);
  });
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
  const send = (method, params = {}, sessionId = tab) => new Promise((r) => { waiting.set(++id, r); socket.send(JSON.stringify({ id, method, params, sessionId })); });
  const { result: { targetId } } = await send('Target.createTarget', { url: 'about:blank' });
  tab = (await send('Target.attachToTarget', { targetId, flatten: true })).result.sessionId;
  for (const part of ['Page', 'Runtime', 'Log', 'Network']) await send(`${part}.enable`);
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
  if (before) await send('Page.addScriptToEvaluateOnNewDocument', { source: before });

  /** Runs a line of JavaScript in the page, and gives back its value. */
  const page = async (expression, where = tab) => {
    const { result } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }, where);
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? 'page error');
    return result.result.value;
  };
  const picture = async (name, where = tab) => {
    if (!pictures) return;
    fs.mkdirSync(pictures, { recursive: true });
    const { result } = await send('Page.captureScreenshot', { format: 'png' }, where);
    fs.writeFileSync(path.join(pictures, `${name}.png`), Buffer.from(result.data, 'base64'));
  };
  const screen = () => page("[...document.querySelectorAll('main > section')].find((s) => !s.hidden).id");
  return {
    page, send, problems, asked, screen,
    go: async (url) => { await send('Page.navigate', { url }); await sleep(1500); },
    text: (name) => page(`document.getElementById('${name}').textContent`),
    click: (name) => page(`document.getElementById('${name}').click()`),
    /** Waits for one of the app's screens to come up. */
    async until(name, seconds) {
      for (const end = Date.now() + seconds * 1000; Date.now() < end; await sleep(70)) if (await screen() === name) return Date.now();
      throw new Error(`waited ${seconds} s for "${name}", still on "${await screen()}"`);
    },
    picture,
    /** Opens a second window beside the first. */
    async beside(url, size) {
      const { result } = await send('Target.createTarget', { url: 'about:blank', newWindow: true }, undefined);
      const other = (await send('Target.attachToTarget', { targetId: result.targetId, flatten: true }, undefined)).result.sessionId;
      for (const part of ['Page', 'Runtime', 'Log']) await send(`${part}.enable`, {}, other);
      await send('Emulation.setDeviceMetricsOverride', { ...size, deviceScaleFactor: 1, mobile: false }, other);
      await send('Page.navigate', { url }, other);
      await sleep(1500);
      return { page: (expression) => page(expression, other), picture: (name) => picture(name, other) };
    },
    async close() {
      const gone = new Promise((r) => { child.once('exit', r); setTimeout(r, 8000); });
      tab = undefined;
      send('Browser.close');
      await gone;
      try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 400 }); } catch { /* the browser was slow to let go of its folder */ }
    },
  };
}
