// Everything you hear. The app and the web page share it.
import { pause, phrase, word } from '../core/voice.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- Tones. A round starts and stops on one, because a tone plays at once and a computer voice can come seconds late.
let sound = null;

/** Browsers only allow sound after a press, so call this from one. */
export function wake() {
  sound ??= new AudioContext();
  sound.resume();
}

function tone(...notes) {
  wake();
  notes.forEach((pitch, i) => {
    const at = sound.currentTime + i * 0.16, o = sound.createOscillator(), g = sound.createGain();
    o.frequency.value = pitch;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(0.35, at + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.5);
    o.connect(g).connect(sound.destination);
    o.start(at);
    o.stop(at + 0.55);
  });
}
export const startTone = () => tone(523, 784);
export const stopTone = () => tone(523, 330);

/** A short, dry click for each breath in the recount. Lower once it's past your number. */
export function tick(past = false) {
  wake();
  const at = sound.currentTime, o = sound.createOscillator(), g = sound.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(past ? 196 : 880, at);
  g.gain.setValueAtTime(past ? 0.4 : 0.16, at);
  g.gain.exponentialRampToValueAtTime(0.001, at + (past ? 0.22 : 0.05));
  o.connect(g).connect(sound.destination);
  o.start(at);
  o.stop(at + 0.25);
}

// ---- Voice. A stand-in until the recorded numbers are in. Only voices on this device: nothing you hear goes through a server.
let speaker = null;
const find = () => {
  const here = speechSynthesis.getVoices().filter((v) => v.localService && v.lang.startsWith('en'));
  speaker = here.find((v) => /zira|samantha/i.test(v.name)) ?? here[0] ?? null;
};
if ('speechSynthesis' in globalThis) { find(); speechSynthesis.onvoiceschanged = find; }

export const canSpeak = () => Boolean(speaker);
export const hush = () => globalThis.speechSynthesis?.cancel();
export const say = (text) => new Promise((done) => {
  if (!speaker) { setTimeout(done, 400); return; }
  const u = new SpeechSynthesisUtterance(text);
  Object.assign(u, { voice: speaker, lang: speaker.lang, rate: 0.95, onend: done, onerror: done });
  setTimeout(done, 4000);
  speechSynthesis.speak(u);
});

/**
 * Counts wrongly, always climbing, starting just off the real number, for as long as on() is true.
 * live: the real number now. speak: how a number is given, aloud unless told otherwise. spoke: hears every number.
 */
export async function mislead({ rand, live, on, speak = (n) => say(word(n)), spoke = () => {} }) {
  while (on()) {
    await sleep(pause(rand));
    for (const n of phrase(rand, Math.max(1, live()))) {
      if (!on()) return;
      spoke(n);
      await speak(n);
    }
  }
}
