// Brightens a dark picture by a fixed amount before SmartSpectra sees it.
// The amount is worked out once and kept, so it can't flicker or look like movement.

const table = (use) => Uint8ClampedArray.from({ length: 256 }, (_, v) => use(v));

/** How much to brighten, from the spread of light in one frame. Nothing if it's bright enough already. */
export function levels(light, step = 7) {
  const shades = new Uint32Array(256);
  let n = 0;
  for (let i = 0; i < light.length; i += step) { shades[light[i]]++; n++; }
  const at = (share) => {
    let sum = 0;
    for (let v = 0; v < 256; v++) { sum += shades[v]; if (sum >= share * n) return v; }
    return 255;
  };
  const low = at(0.02), high = at(0.98);
  const gain = Math.min(5, Math.max(1, 190 / Math.max(1, high - low)));
  if (gain < 1.15) return null;
  return { light: table((v) => (v - low) * gain + 18), colour: table((v) => (v - 128) * Math.min(3, gain) + 128) };
}

/** For the camera's own format: all the light first, then the colour. Changes the picture in place. */
export function liftNv12(pixels, width, height, lift) {
  if (!lift) return;
  const n = width * height;
  for (let i = 0; i < n; i++) pixels[i] = lift.light[pixels[i]];
  for (let i = n; i < pixels.length; i++) pixels[i] = lift.colour[pixels[i]];
}

/** For ordinary red, green, blue pictures. Changes the picture in place. */
export function liftRgba(pixels, lift) {
  if (!lift) return;
  for (let i = 0; i < pixels.length; i += 4) for (let k = 0; k < 3; k++) pixels[i + k] = lift.light[pixels[i + k]];
}

/** The light in each pixel of an ordinary picture. */
export function lumaOf(rgba) {
  const light = new Uint8Array(rgba.length / 4);
  for (let j = 0; j < light.length; j++) light[j] = (rgba[4 * j] * 77 + rgba[4 * j + 1] * 150 + rgba[4 * j + 2] * 29) >> 8;
  return light;
}
