// The viewer's screen: everything the player can't see. It opens beside the game, for someone watching or for a film.
// It has no camera and no connection of its own. The game window passes it the numbers, inside this computer.
import { word } from '../core/voice.js';
import { watch } from './audience.js';
import { INK, RED, outline, put, ringing, solid } from './figures.js';
import { follow } from './follow.js';

const $ = (id) => document.getElementById(id);
const SPAN = 20, PER_SECOND = 20;   // seconds of breathing across the screen, and times it's drawn in a second

let state = null, came = 0, live = null, line = [], drawn = 0;
const clock = () => (state ? state.at + (performance.now() - came) / 1000 : 0);

const away = (n) => { const words = n ? `${word(Math.abs(n))} too ${n > 0 ? 'many' : 'few'}` : 'true'; return words[0].toUpperCase() + words.slice(1); };

/** What a voice said last, and how far that was from the real count when it said it. */
function voice(id, who) {
  const last = state.spoken.filter((s) => (s.who ?? null) === who).at(-1);
  const honest = who && who === state.honest;
  put($(`${id}Said`), honest ? solid : ringing, last?.n ?? null);
  $(`${id}Note`).textContent = last ? `${away(last.n - last.real)}, at breath ${last.real}` : '';
}

function words() {
  const { stage, voices, live: count, said, counted, title, pick, honest } = state;
  if (stage === 'settle') return 'Finding their breathing.';
  if (stage === 'count') return voices > 1 ? 'They hear two voices, and don\'t know which is honest.' : voices ? 'They hear the voice, and see a flat line.' : 'They\'re counting. All they see is a flat line.';
  if (stage === 'ask') return `They're being asked. The camera counted ${count}.`;
  if (stage === 'which') return `They said ${said}. Now, which voice do they believe?`;
  if (stage === 'verdict') return `${(title ?? `They said ${said}. The camera counted ${counted}.`).replace(/^You/, 'They')}${pick ? ` They believed the ${pick === honest ? 'honest' : 'wrong'} voice.` : ''}`;
  return 'Waiting for the next round.';
}

watch((next) => {
  if (!live || next.at < (state?.at ?? 0) - 1) live = follow(clock, SPAN + 4);   // a new connection starts its clock again
  state = next;
  came = performance.now();
  const over = state.to && state.stage !== 'settle' && state.at > state.to + 1;
  if (!over || !line.length) { line = state.line; live.take(line); }   // once a round is over, its last breaths stay on screen
  const playing = ['count', 'ask', 'which', 'verdict'].includes(state.stage), pair = state.voices > 1;
  $('status').textContent = words();
  $('live').hidden = !state.running;
  $('camera').hidden = !playing;
  put($('real'), solid, playing ? state.counted ?? state.live : null);
  $('realNote').textContent = playing ? 'Read from their chest' : '';
  $('one').hidden = !playing || !state.voices;
  $('two').hidden = !playing || !pair;
  $('oneName').textContent = pair ? 'The higher voice' : 'The voice';
  voice('one', pair ? 'high' : null);
  if (pair) voice('two', 'low');
});

// ---- The breathing: one upright line every few pixels, the newest on the right, each counted breath numbered
const canvas = $('trace'), g = canvas.getContext('2d');
let w = 0, h = 0;
new ResizeObserver(() => {
  const sharp = Math.min(2, devicePixelRatio || 1);
  w = canvas.clientWidth; h = canvas.clientHeight;
  canvas.width = Math.round(w * sharp); canvas.height = Math.round(h * sharp);
  g.setTransform(sharp, 0, 0, sharp, 0, 0);
}).observe(canvas);

function number(value, x, y, size) {
  const { width } = outline(value, 38, 19), scale = size / 100;
  g.save();
  g.translate(x - (width * scale) / 2, y);
  g.scale(scale, scale);
  g.lineWidth = 19;
  g.lineJoin = 'round';
  g.strokeStyle = INK;
  for (const [, d, shift] of outline(value, 38, 19).parts.matchAll(/d="([^"]+)" transform="translate\(([-\d.]+)\)"/g)) {
    g.save(); g.translate(Number(shift), 0); g.stroke(new Path2D(d)); g.restore();
  }
  g.restore();
}

function paint() {
  g.clearRect(0, 0, w, h);
  if (!state || !live || !line.length) return;
  const end = Math.min(live.now(), state.to && state.stage !== 'settle' ? state.to + 0.4 : Infinity), top = 46,   // it stops where the round did
     foot = 30, base = h - foot, x = (t) => w - ((end - t) / SPAN) * w;
  const first = line[0][0];
  g.strokeStyle = INK;
  g.lineWidth = 2;
  g.beginPath();
  const step = (5 / w) * SPAN;   // the lines are tied to moments, so they travel with the breathing
  for (let t = Math.max(first, Math.ceil((end - SPAN) / step) * step); t <= end; t += step) {
    g.moveTo(x(t), base);
    g.lineTo(x(t), base - 4 - live.height(t) * (base - top - 4));
  }
  g.stroke();
  g.fillStyle = INK;
  g.fillRect(0, base, w, 3);
  state.tops.forEach((t, i) => { if (t > end - SPAN && t <= end) number(i + 1, Math.min(w - 14, Math.max(14, x(t))), 10, 24); });
  g.font = '600 16px Bahnschrift, "DIN Alternate", "Segoe UI", sans-serif';
  g.textAlign = 'center';
  let clear = -Infinity;
  for (const s of state.spoken) {
    const at = x(s.t);
    if (at < 10 || at > w || state.stage === 'settle' || at - clear < 21) continue;
    clear = at;
    g.fillStyle = s.who && s.who === state.honest ? INK : RED;
    g.fillText(String(s.n), Math.min(w - 10, at), base + 23);
  }
}
const next = (time) => {
  if (time - drawn >= 1000 / PER_SECOND - 4) { drawn = time; paint(); }
  requestAnimationFrame(next);
};
requestAnimationFrame(next);
