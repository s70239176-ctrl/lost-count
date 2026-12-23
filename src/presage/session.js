// Every call to Presage's SmartSpectra SDK is in this file.
// It asks for one thing, the chest line, and keeps it in memory only.

const ONE_SECOND = 1_000_000;   // SmartSpectra counts in microseconds
const STALLED = 60;             // frames refused in a row, about two seconds. Seen live: it stopped taking frames and never said why
const nameOf = (names, value) => Object.keys(names).find((k) => names[k] === value) ?? String(value);

/**
 * One connection to SmartSpectra at a time.
 * load is replaceable so tests can run without the SDK, a key or the internet.
 */
export function createSession({ apiKey, load = () => import('@smartspectra/node-sdk'), idle = 5000 } = {}) {
  let sdk = null, lib = null, queue = Promise.resolve(), timer = null, s = fresh(0);

  function fresh(run) {
    return { run, state: 'off', error: null, code: null, zero: null, last: 0, line: [], codes: [], frames: 0, refused: 0, inARow: 0, insights: 0, recent: [], perSecond: [], delay: [] };
  }
  const seconds = (t) => (Number(t) - s.zero) / ONE_SECOND;
  const inTurn = (job) => (queue = queue.then(job, job));

  async function close() {
    clearTimeout(timer);
    const old = sdk;
    sdk = null;
    if (old) {
      await old.stopAsync().catch(() => {});
      await old.destroy().catch(() => {});
    }
    if (s.state !== 'error') s.state = 'off';
  }

  async function open() {
    await close();
    s = fresh(s.run + 1);
    if (!apiKey) { s.state = 'error'; s.error = 'noKey'; return; }
    try {
      lib ??= await load();
      const mine = new lib.SmartSpectraSDK({
        apiKey,
        requestedMetrics: [lib.MetricType.CHEST_BREATHING],
        enableTelemetry: false,
      });
      sdk = mine;
      s.state = 'starting';
      const on = (event, use) => mine.on(event, (...args) => { if (sdk === mine) use(...args); });   // ignore a connection we've left

      on('processingStatus', (status) => {
        if (nameOf(lib.ProcessingStatus, status) === 'kRunning' && s.state === 'starting') s.state = 'running';
      });
      on('validationStatus', (code, at) => {
        const name = nameOf(lib.ValidationCode, code);
        if (name === s.code) return;
        s.code = name;
        s.codes.push([seconds(at), name]);
      });
      on('metrics', (buffer) => {
        for (const reading of lib.decodeMetrics(buffer).breathing?.upperTrace ?? []) {
          const t = seconds(reading.timestamp);
          if (t > (s.line.at(-1)?.[0] ?? -1)) s.line.push([+t.toFixed(3), +reading.value.toFixed(4)]);
          s.delay.push(seconds(s.last) - t);
        }
      });
      on('insight', () => { s.insights++; });
      on('error', (code) => { s.state = 'error'; s.error = nameOf(lib.SmartSpectraErrorCode, code); });

      mine.useCustomInput();
      mine.start();
    } catch (e) {
      s.state = 'error';
      s.error = nameOf(lib?.SmartSpectraErrorCode ?? {}, e.code ?? 'didNotStart');
    }
  }

  /** What the screen needs, and only what's new since it last asked. */
  function view(lineFrom = 0, codesFrom = 0) {
    return {
      run: s.run, state: s.state, error: s.error, code: s.code, now: s.zero === null ? 0 : seconds(s.last),
      rate: s.recent.length > 1 ? +(((s.recent.length - 1) * ONE_SECOND) / (s.recent.at(-1) - s.recent[0])).toFixed(1) : 0,
      lineFrom, line: s.line.slice(lineFrom), codesFrom, codes: s.codes.slice(codesFrom),
    };
  }

  return {
    view,
    start: () => inTurn(open).then(() => view()),
    stop: () => inTurn(close).then(() => view()),

    /** One camera frame. t is in microseconds and must keep rising. */
    frame(pixels, width, height, t, format = 'nv12') {
      clearTimeout(timer);
      timer = setTimeout(() => inTurn(close), idle);   // the window was closed
      const nv12 = format === 'nv12';
      if (!sdk || s.state === 'error' || !(t > s.last) || pixels.length !== width * height * (nv12 ? 1.5 : 4)) return;
      s.zero ??= t;
      s.last = t;
      s.frames++;
      s.recent.push(t);
      while (t - s.recent[0] > 3 * ONE_SECOND) s.recent.shift();
      const second = Math.floor(seconds(t));
      s.perSecond[second] = (s.perSecond[second] ?? 0) + 1;
      let taken = false;
      try { taken = sdk.sendFrame(pixels, width, height, nv12 ? width : width * 4, nv12 ? lib.PixelFormat.kNV12 : lib.PixelFormat.kRGBA, t); } catch { /* counted as refused */ }
      s.inARow = taken ? 0 : s.inARow + 1;
      if (!taken) s.refused++;
      if (s.state === 'running' && s.inARow >= STALLED) { s.state = 'error'; s.error = 'stalled'; }
    },

    /** Numbers for a check run: how fast it ran, what it said, and the line. Never the picture. */
    record() {
      const d = [...s.delay].sort((a, b) => a - b);
      return {
        run: s.run, state: s.state, error: s.error, seconds: s.zero === null ? 0 : +seconds(s.last).toFixed(1), frames: s.frames, refused: s.refused, insights: s.insights,
        perSecond: Array.from(s.perSecond, (n) => n ?? 0), delay: d.length ? { usual: +d[d.length >> 1].toFixed(2), slowest: +d.at(-1).toFixed(2) } : null, codes: s.codes, line: s.line,
      };
    },
  };
}
