// The webcam: opens it, keeps it near 30 frames a second, and hands each frame to the local program.
import { levels, liftNv12, liftRgba, lumaOf } from './levels.js';

const FAST = 25;          // SmartSpectra ends the session below this
const SHUTTER = 312.5;    // 1/32 of a second, in the browser's units of 1/10,000
const AT_ONCE = 4;        // frames on their way at the same time. Any more and we skip one
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const abilities = (track) => { try { return track.getCapabilities(); } catch { return {}; } };
const ask = (track, settings) => track.applyConstraints({ advanced: [settings] }).then(() => true, () => false);

export class Camera {
  /** onData: called with each answer from the local program. onLost: called if the camera goes away. */
  constructor({ video, onData, onLost }) {
    Object.assign(this, { video, onData, onLost });
    this.fps = 0;
    this.held = false;
    this.sending = false;
    this.have = { line: 0, codes: 0 };
  }

  async open() {
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } } });
    this.track = this.stream.getVideoTracks()[0];
    this.track.addEventListener('ended', () => this.onLost());
    this.video.srcObject = this.stream;
    await this.video.play().catch(() => {});
    await this.#remember();
    addEventListener('pagehide', this.leave = () => this.#putBack(true));
    this.#read();
    await this.#keepFast();
  }

  /** How the camera was set before we touched it. If an earlier window closed too fast to put it back, put it back now. */
  async #remember() {
    const left = JSON.parse(localStorage.getItem('camera-before') ?? 'null');
    if (left) {
      await ask(this.track, { exposureMode: 'continuous', ...left });
      localStorage.removeItem('camera-before');
    }
    const now = this.track.getSettings(), can = abilities(this.track);
    this.before = left ?? Object.fromEntries(['brightness', 'contrast'].filter((k) => can[k] && typeof now[k] === 'number').map((k) => [k, now[k]]));
  }

  #putBack(leaving = false) {
    if (!this.held) return;
    this.held = false;
    ask(this.track, { exposureMode: 'continuous', ...this.before });
    localStorage.removeItem('camera-before');
    if (leaving) for (const end = performance.now() + 400; performance.now() < end;);   // give the camera time to hear it
  }

  /** Indoors, webcams slow down to gather light. Holding the shutter keeps them fast, and darker, so we then find the clearest picture. */
  async #keepFast() {
    await sleep(4200);
    if (this.fps >= FAST) return;
    const can = abilities(this.track);
    if (!can.exposureMode?.includes('manual') || !can.exposureTime) return;
    const hold = { exposureMode: 'manual', exposureTime: Math.min(can.exposureTime.max, Math.max(can.exposureTime.min, SHUTTER)) };
    localStorage.setItem('camera-before', JSON.stringify(this.before));   // kept in this browser until they're put back
    this.held = await ask(this.track, { ...hold, ...this.before });
    await sleep(2500);
    if (!can.brightness || !can.contrast || this.#picture().mean >= 60) return;
    const tried = [];
    const share = (range, part) => Math.round(range.min + (range.max - range.min) * part);
    for (const brightness of [this.before.brightness, share(can.brightness, 0.75), can.brightness.max]) {
      for (const contrast of [this.before.contrast, can.contrast.max]) {
        await ask(this.track, { ...hold, brightness, contrast });
        await sleep(700);
        tried.push({ brightness, contrast, ...this.#picture() });
      }
    }
    // The most detail wins, as long as little of it is lost to pure black or white.
    const worth = (t) => t.spread * (t.low < 3 ? 0.7 : 1);
    const best = tried.filter((t) => t.high < 245).sort((a, b) => worth(b) - worth(a))[0] ?? this.before;
    await ask(this.track, { ...hold, brightness: best.brightness, contrast: best.contrast });
    await sleep(1500);
  }

  /** How light and how detailed the picture is, from a thumbnail that is never kept. */
  #picture() {
    this.small ??= Object.assign(document.createElement('canvas'), { width: 64, height: 48 }).getContext('2d', { willReadFrequently: true });
    this.small.drawImage(this.video, 0, 0, 64, 48);
    const light = [...lumaOf(this.small.getImageData(0, 0, 64, 48).data)].sort((a, b) => a - b);
    const mean = light.reduce((a, b) => a + b, 0) / light.length;
    const spread = Math.sqrt(light.reduce((a, b) => a + (b - mean) ** 2, 0) / light.length);
    return { mean, spread, low: light[Math.floor(light.length * 0.05)], high: light[Math.floor(light.length * 0.95)] };
  }

  get light() { return Math.round(this.#picture().mean); }

  /** Reads every frame straight from the camera, so a busy screen can't slow it down. */
  async #read() {
    this.copy = this.track.clone();
    const reader = new MediaStreamTrackProcessor({ track: this.copy, maxBufferSize: 3 }).readable.getReader();
    const epoch = Math.round(performance.timeOrigin * 1000);
    let zero = null, flying = 0, last = 0;
    const came = [];
    for (;;) {
      const { value: frame, done } = await reader.read();
      if (done) return;
      const at = performance.now();
      came.push(at);
      while (at - came[0] > 3000) came.shift();
      this.fps = came.length > 5 ? ((came.length - 1) * 1000) / (at - came[0]) : 0;
      zero ??= frame.timestamp;
      const t = epoch + frame.timestamp - zero;
      if (!this.sending || flying >= AT_ONCE || t <= last) { frame.close(); continue; }
      last = t;
      flying++;
      this.#send(frame, t).catch(() => this.sending && this.onData(null)).finally(() => { flying--; });
    }
  }

  async #send(frame, t) {
    const p = await pack(frame, () => (this.big ??= Object.assign(document.createElement('canvas'), { width: 640, height: 480 }).getContext('2d', { willReadFrequently: true })));
    const nv12 = p.format === 'nv12';
    if (this.lift === undefined) this.lift = levels(nv12 ? p.pixels.subarray(0, p.width * p.height) : lumaOf(p.pixels));   // kept until relift(), so it can't flicker
    if (nv12) liftNv12(p.pixels, p.width, p.height, this.lift); else liftRgba(p.pixels, this.lift);
    const answer = await fetch(`/api/frame?w=${p.width}&h=${p.height}&f=${p.format}&t=${t}&line=${this.have.line}&codes=${this.have.codes}`, { method: 'POST', body: p.pixels });
    if (!answer.ok) throw new Error('refused');
    this.onData(await answer.json());
  }

  start() { this.lift = undefined; this.have = { line: 0, codes: 0 }; this.sending = true; }
  pause() { this.sending = false; }
  relift() { this.lift = undefined; }

  close() {
    this.pause();
    this.#putBack();
    removeEventListener('pagehide', this.leave);
    setTimeout(() => { this.copy?.stop(); this.track?.stop(); }, 500);
    this.video.srcObject = null;
  }
}

/** The camera's own picture, as small as SmartSpectra accepts. */
async function pack(frame, canvas) {
  const width = frame.codedWidth & ~1, height = frame.codedHeight & ~1;
  try {
    if (frame.format !== 'NV12' && frame.format !== 'I420') {
      const g = canvas();
      g.drawImage(frame, 0, 0, 640, 480);
      return { pixels: g.getImageData(0, 0, 640, 480).data, width: 640, height: 480, format: 'rgba' };
    }
    const raw = new Uint8Array(frame.allocationSize());
    const planes = await frame.copyTo(raw);
    const pixels = new Uint8Array(width * height * 1.5);
    const row = (plane, y, length) => raw.subarray(planes[plane].offset + y * planes[plane].stride, planes[plane].offset + y * planes[plane].stride + length);
    for (let y = 0; y < height; y++) pixels.set(row(0, y, width), y * width);
    for (let y = 0; y < height / 2; y++) {
      const at = width * height + y * width;
      if (frame.format === 'NV12') { pixels.set(row(1, y, width), at); continue; }
      const u = row(1, y, width / 2), v = row(2, y, width / 2);
      for (let x = 0; x < width / 2; x++) { pixels[at + 2 * x] = u[x]; pixels[at + 2 * x + 1] = v[x]; }
    }
    return { pixels, width, height, format: 'nv12' };
  } finally { frame.close(); }
}
