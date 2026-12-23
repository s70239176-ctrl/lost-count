import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from '../../src/server.js';
import { createSession } from '../../src/presage/session.js';

/** Stands in for the SDK: remembers how it was called, and lets a test speak for it. */
function pretendSdk() {
  const made = [];
  class SmartSpectraSDK {
    constructor(options) { this.options = options; this.on_ = {}; this.sent = []; this.closed = false; made.push(this); }
    on(event, f) { this.on_[event] = f; return this; }
    say(event, ...args) { this.on_[event]?.(...args); }
    useCustomInput() { this.custom = true; return this; }
    start() { this.started = true; }
    sendFrame(...args) { this.sent.push(args); return !this.deaf; }
    async stopAsync() { this.closed = true; }
    async destroy() {}
  }
  return {
    made, SmartSpectraSDK, MetricType: { CHEST_BREATHING: 7 }, PixelFormat: { kRGBA: 2, kNV12: 4 }, ProcessingStatus: { kRunning: 3 }, ValidationCode: { kOk: 0, kChestNotVisible: 9 }, SmartSpectraErrorCode: { kNetworkError: 5 },
    decodeMetrics: (readings) => ({ breathing: { upperTrace: readings } }),
  };
}
const frame = new Uint8Array(4 * 4 * 1.5);

test('asks for the chest line only, with usage reports off', async () => {
  const sdk = pretendSdk(), s = createSession({ apiKey: 'k', load: async () => sdk });
  await s.start();
  assert.deepEqual(sdk.made[0].options, { apiKey: 'k', requestedMetrics: [7], enableTelemetry: false });
  assert.ok(sdk.made[0].custom && sdk.made[0].started);
  await s.stop();
  assert.ok(sdk.made[0].closed);
});

test('passes frames in, and hands back only what is new, on the camera\'s clock', async () => {
  const sdk = pretendSdk(), s = createSession({ apiKey: 'k', load: async () => sdk });
  await s.start();
  const lib = sdk.made[0];
  lib.say('processingStatus', 3);
  s.frame(frame, 4, 4, 5_000_000); s.frame(frame, 4, 4, 5_033_000); s.frame(frame, 4, 4, 5_033_000); s.frame(new Uint8Array(3), 4, 4, 6_000_000);
  assert.equal(lib.sent.length, 2);
  lib.say('validationStatus', 0, 5_000_000); lib.say('validationStatus', 0, 5_033_000);
  lib.say('metrics', [{ timestamp: 5_000_000, value: 1 }, { timestamp: 5_033_000, value: 2 }]);
  assert.deepEqual(s.view().line, [[0, 1], [0.033, 2]]);
  assert.deepEqual(s.view(1, 1).line, [[0.033, 2]]);
  assert.deepEqual([s.view().codes, s.view(0, 1).codes, s.view().state], [[[0, 'kOk']], [], 'running']);
  await s.stop();
});

test('a dropped connection is reported, and a new one starts clean', async () => {
  const sdk = pretendSdk(), s = createSession({ apiKey: 'k', load: async () => sdk });
  await s.start();
  s.frame(frame, 4, 4, 1_000_000);
  sdk.made[0].say('metrics', [{ timestamp: 1_000_000, value: 1 }]);
  sdk.made[0].say('error', 5);
  assert.deepEqual([s.view().state, s.view().error], ['error', 'kNetworkError']);
  const again = await s.start();
  assert.deepEqual([again.state, again.error, again.line, again.run], ['starting', null, [], 2]);
  sdk.made[0].say('metrics', [{ timestamp: 9, value: 9 }]);   // the old connection has no say any more
  assert.deepEqual(s.view().line, []);
  await s.stop();
});

test('notices when it silently stops taking frames', async () => {
  const sdk = pretendSdk(), s = createSession({ apiKey: 'k', load: async () => sdk });
  await s.start();
  sdk.made[0].say('processingStatus', 3);
  let t = 1_000_000;
  const send = (n) => { for (let i = 0; i < n; i++) s.frame(frame, 4, 4, t += 33_000); };
  send(10); sdk.made[0].deaf = true; send(59);
  assert.equal(s.view().state, 'running');
  sdk.made[0].deaf = false; send(1); sdk.made[0].deaf = true; send(60);   // one frame taken starts the count again
  assert.deepEqual([s.view().state, s.view().error, s.record().refused], ['error', 'stalled', 119]);
  await s.stop();
});

test('says so when there is no key, and closes itself when frames stop', async () => {
  assert.equal((await createSession({ load: async () => pretendSdk() }).start()).error, 'noKey');
  const sdk = pretendSdk(), s = createSession({ apiKey: 'k', load: async () => sdk, idle: 30 });
  await s.start();
  s.frame(frame, 4, 4, 1_000_000);
  await new Promise((r) => setTimeout(r, 80));
  assert.ok(sdk.made[0].closed);
});

test('the local program only answers this computer, and never serves other files', async () => {
  const s = createSession({ apiKey: 'k', load: async () => pretendSdk() });
  const server = createServer({ session: s });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const status = async (url, options) => (await fetch(base + url, options)).status;
  assert.equal(await status('/'), 200);
  for (const url of ['/core/breaths.js', '/web/', '/web/web.js', '/web/round.json', '/src/app/style.css']) assert.equal(await status(url), 200, url);
  for (const url of ['/.env', '/app/../../.env', '/app/%2e%2e/%2e%2e/.env', '/presage/session.js', '/src/presage/session.js', '/web/../.env', '/logs/x.json', '/src/server.js', '/server.js', '/package.json']) assert.notEqual(await status(url), 200, url);
  assert.equal(await status('/api/start', { method: 'POST', headers: { origin: 'https://example.com' } }), 403);
  assert.equal(await status('/api/note', { method: 'POST', body: '{}' }), 404);   // nothing is saved unless it's a check run
  assert.match((await fetch(base)).headers.get('content-security-policy'), /connect-src 'self'/);
  server.close();
  server.closeAllConnections();
});
