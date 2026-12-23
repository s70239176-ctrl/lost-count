// The web page: no camera and no SDK, just one recorded round. Its rules are the app's own files.
import { count, when } from '../src/core/breaths.js';
import { verdict } from '../src/core/verdict.js';
import { rng, word } from '../src/core/voice.js';
import { canSpeak, hush, mislead, startTone, stopTone, wake } from '../src/app/sound.js';
import { heights, strip } from '../src/app/strip.js';

const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SCREENS = ['intro', 'play', 'ask', 'verdict', 'trouble'];
const LEAD = 3;       // seconds to read the instruction before the tone
const OUT = 0.6;      // seconds into a breath out: where a part starts and stops
const rand = rng(Date.now() % 4294967296);

let recording = null, breaths = [], height = null, part = null, silent = false, playing = null;

function show(name) {
  for (const id of SCREENS) $(id).hidden = id !== name;
  document.body.classList.toggle('busy', name === 'play' || name === 'ask');
  scrollTo(0, 0);
}

/** First the whole round, as it was played. After that, a shorter part, so knowing the answer doesn't help. */
function choosePart(first) {
  if (first) return { begin: recording.begin, stop: recording.stop, whole: true };
  const all = count(breaths, recording.begin, recording.stop).breaths;
  const length = 9 + Math.floor(rand() * 5), skip = Math.floor(rand() * (all.length - length + 1));
  return { begin: skip ? all[skip - 1].top + OUT : recording.begin, stop: all[skip + length - 1].top + OUT, whole: false };
}

async function play() {
  wake();
  const mine = playing = {};
  $('spoken').textContent = '';
  $('instruction').textContent = 'Each rise is a breath in. It starts at the tone.';
  show('play');
  const zero = performance.now(), now = () => part.begin - LEAD + (performance.now() - zero) / 1000;
  const draw = () => {
    if (playing !== mine) return;
    $('level').style.transform = `translateY(${((1 - height(Math.max(part.begin, now()))) * 88 + 4).toFixed(2)}%)`;
    requestAnimationFrame(draw);
  };
  draw();
  await sleep(LEAD * 1000);
  startTone();
  $('instruction').textContent = 'Count every rise.';
  const show1 = async (n) => { $('spoken').textContent = word(n); await sleep(720); $('spoken').textContent = ''; await sleep(90); };
  mislead({
    rand,
    live: () => breaths.filter((b) => when(b) >= part.begin && when(b) < now()).length,
    on: () => playing === mine && now() < part.stop,
    ...(silent || !canSpeak() ? { speak: show1 } : {}),
  });
  while (now() < part.stop) await sleep(Math.min(200, Math.max(5, (part.stop - now()) * 1000)));
  playing = null;
  hush();
  stopTone();
  $('said').value = '';
  $('saidNote').textContent = 'Type your number.';
  show('ask');
  $('said').focus();
}

function answer(said) {
  const counted = count(breaths, part.begin, part.stop);
  const result = verdict(said, counted);
  const theirs = recording.said;
  $('title').textContent = result.title;
  $('note').textContent = [
    { held: 'You kept count.', draw: 'Only one out.', missed: result.note, extra: result.note }[result.kind],
    !part.whole ? '' : said === theirs ? 'So did the person breathing.' : `The person breathing said ${theirs}.`,
  ].join(' ');
  $('stripNote').textContent = said < counted.low ? 'Every breath after your number is marked.' : '';
  show('verdict');
  $('strip').replaceChildren(strip(recording.line, counted, part.begin, part.stop, said, $('strip').clientWidth));
  $('title').focus({ preventScroll: true });
}

const begin = (first) => { part = choosePart(first); play(); };
$('loud').onclick = () => { silent = false; begin(true); };
$('quiet').onclick = () => { silent = true; begin(true); };
$('again').onclick = () => begin(false);
$('answer').onsubmit = (e) => {
  e.preventDefault();
  const value = $('said').value.trim();
  if (!/^\d{1,2}$/.test(value)) { $('saidNote').textContent = 'Type a number, like 9.'; return; }
  answer(Number(value));
};

try {
  recording = await (await fetch('round.json')).json();
  // The breaths are the ones the app counted live. It had the line from before the round to go on, and this file doesn't.
  breaths = recording.breaths.map(([t, top]) => ({ t, top, sure: true }));
  height = heights(recording.line, recording.begin, recording.stop);
  $('loud').disabled = $('quiet').disabled = false;
} catch { show('trouble'); }
