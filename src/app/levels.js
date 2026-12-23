// Brightens a dark picture by a fixed amount before Presage sees it. The amount is set once, from the first frame, so it can't flicker or look like movement.
export function levels(y, step = 7) {
  const h = new Uint32Array(256); let n = 0; for (let i = 0; i < y.length; i += step) { h[y[i]]++; n++; }
  const at = (p) => { let s = 0; for (let v = 0; v < 256; v++) { s += h[v]; if (s >= p * n) return v; } return 255; };
  const lo = at(.02), hi = at(.98); const gain = Math.min(5, Math.max(1, 190 / Math.max(1, hi - lo))); return gain < 1.15 ? null : { lo, gain };
}
const table = (f) => Uint8ClampedArray.from({ length: 256 }, (_, v) => f(v));
/** For the camera's own format: brightness first, then colour. Changes the picture in place. */
export function liftNv12(px, w, h, L) { if (!L) return px; L.a ??= table((v) => (v - L.lo) * L.gain + 18); L.b ??= table((v) => (v - 128) * Math.min(3, L.gain) + 128); const n = w * h; for (let i = 0; i < n; i++) px[i] = L.a[px[i]]; for (let i = n; i < px.length; i++) px[i] = L.b[px[i]]; return px; }
export function liftRgba(px, L) { if (!L) return px; L.a ??= table((v) => (v - L.lo) * L.gain + 18); for (let i = 0; i < px.length; i += 4) { px[i] = L.a[px[i]]; px[i + 1] = L.a[px[i + 1]]; px[i + 2] = L.a[px[i + 2]]; } return px; }
export const lumaOf = (rgba) => { const y = new Uint8Array(rgba.length / 4); for (let i = 0, j = 0; j < y.length; i += 4, j++) y[j] = (rgba[i] * 77 + rgba[i + 1] * 150 + rgba[i + 2] * 29) >> 8; return y; };
