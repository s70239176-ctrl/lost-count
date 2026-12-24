// The web page: no camera and no SDK, just one recorded round, or one that came inside a link. Its rules are the app's own files.
import { count, when } from '../src/core/breaths.js';
import { unpack } from '../src/core/link.js';
import { Pair, VOICES, judge, trust } from '../src/core/pair.js';
import { verdict } from '../src/core/verdict.js';
import { phrase, rng, word } from '../src/core/voice.js';
import { put, ringing, solid } from '../src/app/figures.js';
import { recount } from '../src/app/recount.js';
import { calm, ribbon } from '../src/app/ribbon.js';
import { argue, canSpeak, hush, mislead, say, startTone, stopTone, tick, wake } from '../src/app/sound.js';
import { heights, reveal, savePicture, strip } from '../src/app/strip.js';
import { chart } from './chart.js';

const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SCREENS = ['intro', 'play', 'ask', 'which', 'verdict', 'trouble'];
const LEAD = 3;       // seconds to read the instruction before the tone
const OUT = 0.6;      // seconds into a breath out: where a part starts and stops
const rand = rng(Date.now() % 4294967296);

let recording = null, breaths = [], height = null, part = null, silent = false, mute = false, playing = null, spoken = [], stopBand = () => {};
let pair = null, said = null;   // the two voices, when there are two

function show(name) {
  stopBand();
  for (const id of SCREENS) $(id).hidden = id !== name;
  document.body.classList.toggle('busy', ['play', 'ask', 'which'].includes(name));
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
  const length = Math.min(all.length, 11 + Math.floor(rand() * 4)), skip = Math.floor(rand() * (all.length - length + 1));
  return { begin: skip ? all[skip - 1].top + OUT : recording.begin, stop: all[skip + length - 1].top + OUT, whole: false };
}

async function play() {
  wake();
  const mine = playing = {};
  spoken = [];
  pair = part.whole ? null : new Pair({ rand, length: count(breaths, part.begin, part.stop).n });
  put($('spoken'), ringing, null);
  mute = silent || !canSpeak();
  $('instruction').textContent = silent ? 'Each rise is a breath in. Wait for the word Count.' : 'Each rise is a breath in. It starts at the tone.';
  show('play');
  const zero = performance.now(), now = () => part.begin - LEAD + (performance.now() - zero) / 1000;
  stopBand = ribbon($('band'), { height, now: () => Math.max(part.begin, now()) });
  await sleep(LEAD * 1000);
  if (!silent) startTone();
  $('instruction').textContent = 'Count every rise.';
  if (pair && !mute) say('One of us will tell you the truth.', 'low');
  const showOne = async (n, who = null) => { $('spoken').dataset.who = who ?? ''; put($('spoken'), ringing, n); await (mute ? sleep(760) : say(word(n), who)); put($('spoken'), ringing, null); if (mute) await sleep(120); };
  const soFar = () => breaths.filter((b) => when(b) >= part.begin && when(b) < now());
  const talk = {
    live: () => soFar().length,
    on: () => playing === mine && now() < part.stop,
    spoke: (n, who) => spoken.push([now(), n, who, soFar().at(-1)?.top]),
    speak: showOne,
  };
  if (pair) argue({ pair, ...talk }); else mislead({ rand, ...talk });
  while (now() < part.stop) await sleep(Math.min(200, Math.max(5, (part.stop - now()) * 1000)));
  playing = null;
  hush();
  if (!silent) stopTone();
  $('said').value = '';
  put($('typed'), solid, '');
  $('saidNote').textContent = 'Type your number.';
  show('ask');
  $('said').focus();
}

/** What to call a voice. Without sound there's no pitch to go by, only the side its numbers were on. */
const called = (who) => (mute ? { high: 'the left', low: 'the right' } : { high: 'the higher voice', low: 'the deeper voice' })[who];
const capital = (words) => words[0].toUpperCase() + words.slice(1);

function askWhich() {
  $('whichTitle').textContent = mute ? 'Which side told the truth?' : 'Which voice told the truth?';
  for (const who of VOICES) document.querySelector(`#which [data-who=${who}] span`).textContent = capital(called(who));
  for (const who of VOICES) put($(who === 'high' ? 'whichHigh' : 'whichLow'), ringing, spoken.filter((s) => s[2] === who).at(-1)?.[1] ?? null);
  show('which');
  $('whichTitle').focus({ preventScroll: true });
}

async function answer(pick = null) {
  const counted = { ...count(breaths, part.begin, part.stop), void: false };
  if (part.whole && recording.low !== undefined) Object.assign(counted, { low: recording.low, high: recording.high });   // a link brings the camera's own range
  const result = verdict(said, counted);
  const judged = pair && judge(pair, spoken.map(([, n, who, upTo]) => ({ n, who, upTo })), counted.breaths);
  const theirs = recording.said;
  $('title').textContent = result.title;
  $('note').textContent = [
    { held: 'You kept count.', draw: 'Only one out.', missed: result.note, extra: result.note }[result.kind],
    judged ? trust(pick, judged) : '',
    !part.whole || theirs === null ? '' : said === theirs ? 'So did the person breathing.' : `The person breathing said ${theirs}.`,
  ].filter(Boolean).join(' ');
  $('stripNote').textContent = `${said < counted.low ? 'The dark part is everything after your number. ' : ''}${judged?.stands ? `Under the line, ${called('high')} is on top. Black is the honest ${mute ? 'side' : 'voice'}, and red is the other.` : 'Red is what was said, and when.'}`;
  const box = $('verdict');
  box.classList.add('printing');
  show('verdict');
  put($('scoreYou'), solid, said);
  put($('scoreCamera'), solid, 0);
  $('voiceScore').hidden = Boolean(judged);
  put($('scoreVoice'), ringing, spoken.at(-1)?.[1] ?? null);
  for (const who of VOICES) {
    const box = $(who === 'high' ? 'scoreHigh' : 'scoreLow');
    box.parentElement.hidden = !judged;
    box.previousElementSibling.textContent = `${capital(called(who).replace('the ', ''))}, out by`;
    if (judged) put(box, judged.stands && who === judged.honest ? solid : ringing, Math.abs(judged[who]));
  }
  $('again').textContent = judged ? 'Two voices again, another part' : 'Now two voices, one honest';
  const printed = strip(recording.line, counted, part.begin, part.stop, { said, voice: spoken, width: $('strip').clientWidth, tall: innerHeight * 0.18 });
  $('strip').replaceChildren(printed);
  $('title').focus({ preventScroll: true });
  await recount(printed, { from: part.begin, to: part.stop, tops: counted.breaths.map((b) => b.top), count: (n) => { put($('scoreCamera'), solid, n); if (n && !silent) tick(n > said); } });
  box.classList.remove('printing');
  if (judged?.stands) reveal(printed, judged.honest);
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
  said = Number(value);
  if (pair) askWhich(); else answer();
};
for (const button of document.querySelectorAll('#which [data-who]')) button.onclick = () => answer(button.dataset.who);

/** A round inside the address of this page. Browsers keep that part to themselves: it isn't sent to the website. */
function fromLink(text) {
  const round = unpack(text);
  if (!round) {
    $('troubleTitle').textContent = 'This link isn\'t complete.';
    $('troubleNote').textContent = 'Part of it may have been cut off. Ask for it again, or play the first round.';
    $('original').hidden = false;
    show('trouble');
    return null;
  }
  // The voice for the first screen only. In the round, it follows the breathing as it always does.
  const voice = [];
  for (let t = 3; t < round.stop; t += 4.2) phrase(rand, Math.max(1, round.breaths.filter((b) => when(b) < t).length)).forEach((n, i) => voice.push([t + i * 0.9, n]));
  const seconds = Math.round(round.stop);
  $('headline').innerHTML = 'Count my breaths.<br>Ignore the voice.';
  $('lead').textContent = `Someone sent you ${seconds} seconds of their breathing. They counted it too. See if you match the camera.`;
  $('aside').textContent = 'The round came inside the link. This page has no camera and saves nothing.';
  $('source').firstChild.textContent = 'A round sent by link';
  $('sourceMore').textContent = '';
  return { ...round, voice };
}

const LINK = /^#r=(.+)$/, TWO = '#two';   // a round someone sent, or straight to the two voices
addEventListener('hashchange', () => { if (LINK.test(location.hash) || location.hash === TWO) location.reload(); });
if (location.hash === TWO) {
  $('headline').innerHTML = 'Two voices.<br>One tells the truth.';
  $('lead').textContent = 'Both count the breaths with you, and both start out right. Then one drifts away.';
  $('aside').innerHTML = 'Under a minute. No camera, and nothing is saved.<br>Here you can see each breath. With your own, the lines go flat.';
  $('loud').onclick = () => { silent = false; begin(false); };
  $('quiet').onclick = () => { silent = true; begin(false); };
}
try {
  const sent = LINK.exec(location.hash)?.[1];
  recording = sent ? fromLink(sent) : await (await fetch('round.json')).json();
  if (recording) {
    // The breaths are the ones the app counted live. It had the line from before the round to go on, and this page doesn't.
    breaths = sent ? recording.breaths : recording.breaths.map(([t, top]) => ({ t, top, sure: true }));
    height = heights(recording.line, recording.begin, recording.stop);
    $('loud').disabled = $('quiet').disabled = false;
    hero();
  }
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
