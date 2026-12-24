// The web page: no camera and no SDK, just one recorded round. Its rules are the app's own files.
import { count, when } from '../src/core/breaths.js';
import { verdict } from '../src/core/verdict.js';
import { rng, word } from '../src/core/voice.js';
import { put, ringing, solid } from '../src/app/figures.js';
import { recount } from '../src/app/recount.js';
import { calm, ribbon } from '../src/app/ribbon.js';
import { canSpeak, hush, mislead, say, startTone, stopTone, tick, wake } from '../src/app/sound.js';
import { heights, savePicture, strip } from '../src/app/strip.js';
import { chart } from './chart.js';

const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SCREENS = ['intro', 'play', 'ask', 'verdict', 'trouble'];
const LEAD = 3;       // seconds to read the instruction before the tone
const OUT = 0.6;      // seconds into a breath out: where a part starts and stops
const rand = rng(Date.now() % 4294967296);

let recording = null, breaths = [], height = null, part = null, silent = false, playing = null, spoken = [], stopBand = () => {};

function show(name) {
  stopBand();
  for (const id of SCREENS) $(id).hidden = id !== name;
  document.body.classList.toggle('busy', name === 'play' || name === 'ask');
  $('more').hidden = !['intro', 'verdict'].includes(name);
  $('source').hidden = name !== 'verdict';
  $('links').hidden = name === 'verdict';
  scrollTo(0, 0);
}

/** The first screen moves with the recorded breathing, and shows the last thing the voice said. */
function hero() {
  const zero = performance.now(), long = recording.stop - 6, now = () => 6 + ((performance.now() - zero) / 1000) % long;
  const still = calm();
  stopBand = ribbon($('heroBand'), { height, now: still ? () => 14.6 : now, still, centre: innerWidth > 860 ? 0.8 : 0.5 });
  const says = () => {
    if ($('intro').hidden) return;
    const t = still ? 20 : now(), said = recording.voice.filter(([at]) => at <= t).at(-1) ?? recording.voice[0];
    put($('heroSaid'), ringing, said[1]);
    if (!still) setTimeout(says, 120);
  };
  says();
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
  spoken = [];
  put($('spoken'), ringing, null);
  $('instruction').textContent = 'Each rise is a breath in. It starts at the tone.';
  show('play');
  const zero = performance.now(), now = () => part.begin - LEAD + (performance.now() - zero) / 1000;
  stopBand = ribbon($('band'), { height, now: () => Math.max(part.begin, now()) });
  await sleep(LEAD * 1000);
  startTone();
  $('instruction').textContent = 'Count every rise.';
  const mute = silent || !canSpeak();
  const show1 = async (n) => { put($('spoken'), ringing, n); await (mute ? sleep(760) : say(word(n))); put($('spoken'), ringing, null); if (mute) await sleep(120); };
  mislead({
    rand,
    live: () => breaths.filter((b) => when(b) >= part.begin && when(b) < now()).length,
    on: () => playing === mine && now() < part.stop,
    spoke: (n) => spoken.push([now(), n]),
    speak: show1,
  });
  while (now() < part.stop) await sleep(Math.min(200, Math.max(5, (part.stop - now()) * 1000)));
  playing = null;
  hush();
  stopTone();
  $('said').value = '';
  put($('typed'), solid, '');
  $('saidNote').textContent = 'Type your number.';
  show('ask');
  $('said').focus();
}

async function answer(said) {
  const counted = count(breaths, part.begin, part.stop);
  const result = verdict(said, counted);
  const theirs = recording.said;
  $('title').textContent = result.title;
  $('note').textContent = [
    { held: 'You kept count.', draw: 'Only one out.', missed: result.note, extra: result.note }[result.kind],
    !part.whole ? '' : said === theirs ? 'So did the person breathing.' : `The person breathing said ${theirs}.`,
  ].join(' ');
  $('stripNote').textContent = `${said < counted.low ? 'The dark part is everything after your number. ' : ''}Red is what the voice said, and when.`;
  const box = $('verdict');
  box.classList.add('printing');
  show('verdict');
  put($('scoreYou'), solid, said);
  put($('scoreCamera'), solid, 0);
  put($('scoreVoice'), ringing, spoken.at(-1)?.[1] ?? null);
  const printed = strip(recording.line, counted, part.begin, part.stop, { said, voice: spoken, width: $('strip').clientWidth, tall: innerHeight * 0.18 });
  $('strip').replaceChildren(printed);
  $('title').focus({ preventScroll: true });
  await recount(printed, { from: part.begin, to: part.stop, tops: counted.breaths.map((b) => b.top), count: (n) => { put($('scoreCamera'), solid, n); if (n && !silent) tick(n > said); } });
  box.classList.remove('printing');
  $('save').onclick = () => savePicture(printed, result.title);
}

const begin = (first) => { part = choosePart(first); play(); };
$('loud').onclick = () => { silent = false; begin(true); };
$('quiet').onclick = () => { silent = true; begin(true); };
$('again').onclick = () => begin(false);
$('said').oninput = () => put($('typed'), solid, $('said').value.replace(/\D/g, ''));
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
  hero();
} catch (e) { console.error(e); show('trouble'); }

// ---- Below the game
put($('artYou'), solid, 12);
put($('artVoice'), ringing, 14);
if (recording) {
  const from = 0, to = 15.6, wide = $('artCamera').clientWidth || 340, some = breaths.filter((b) => b.top < to);
  const drawn = strip(recording.line, { n: some.length, low: some.length, high: some.length, breaths: some }, from, to, { width: wide });
  $('artCamera').replaceChildren(drawn);
}
try {
  const { sets } = await (await fetch('../evidence/results.json')).json();
  chart($('chart'), sets);
  const all = sets.flatMap((s) => s.rounds), stood = all.filter((r) => !r.void), off = stood.map((r) => Math.abs(r.camera - r.clicks));
  put($('factOne'), solid, off.filter((d) => d <= 1).length, { colour: '#ffffff' });
  put($('factTwo'), solid, off.filter((d) => !d).length, { colour: '#ffffff' });
  put($('factThree'), solid, all.length - stood.length, { colour: '#ffffff' });
  $('factOne').setAttribute('aria-label', off.filter((d) => d <= 1).length);
  $('factOne').nextElementSibling.textContent = `of the ${stood.length} rounds it stood by were within one breath of the clicks`;
} catch (e) { console.error(e); $('chart').textContent = 'The results didn\'t load. They\'re in the code, under evidence.'; }
