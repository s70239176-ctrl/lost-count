// The screens, in the order you meet them. The rules live in src/core, the SDK in src/presage.
import { Round, ROUNDS, broken, pickLength } from '../core/round.js';
import { verdict } from '../core/verdict.js';
import { rng } from '../core/voice.js';
import { ADVICE, TROUBLE } from './advice.js';
import { Camera } from './camera.js';
import { hush, mislead, say, startTone, stopTone, wake } from './sound.js';
import { heights, path, strip } from './strip.js';

const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const post = (url, body) => fetch(url, { method: 'POST', body }).then((r) => r.json());
const SCREENS = ['consent', 'place', 'ready', 'settle', 'count', 'ask', 'verdict', 'over', 'trouble'];
const IN_PLACE = 5;      // seconds SmartSpectra must be happy with where you sit
const TAIL = 2.5;        // seconds of line we wait for after "Stop"
const TRIES = 4;         // reconnections before we say so
const AGAIN = { kNetworkError: 'The connection dropped.', stalled: 'The connection stopped answering.', kSustainedLowFrameRate: 'The camera slowed down.' };   // worth reconnecting for

let camera = null, stage = 'consent', check = false, seed = Date.now() % 4294967296;
let data = blank(), failures = 0, reconnects = 0, okSince = null, awaySince = null;
let level = 0, length = 0, round = null, history = [], broke = null, hidden = false, said = null, clicks = [], spoken = [];
let rand = rng(seed);
let after = newGame, lifted = 0;   // after: where to go once you're in place, or press Next

function blank() { return { run: 0, state: 'off', error: null, code: null, now: 0, rate: 0, line: [], codes: [], at: 0 }; }
const clock = () => data.now + (data.at ? (performance.now() - data.at) / 1000 : 0);   // seconds, on the camera's clock

function show(name) {
  stage = name;
  for (const id of SCREENS) $(id).hidden = id !== name;
  document.body.classList.toggle('busy', name === 'count' || name === 'ask');
  $('live').hidden = !['place', 'ready', 'settle', 'verdict'].includes(name) || data.state !== 'running';
  document.querySelector(`#${name} button, #${name} input`)?.focus();
}

// ---- Camera and connection
function onData(answer) {
  if (!camera?.sending) return;   // a late answer about a connection we've already left
  if (!answer) { if (++failures > 8) trouble('closed'); return; }
  failures = 0;
  if (answer.run !== data.run) data = { ...blank(), run: answer.run };
  for (const key of ['line', 'codes']) {
    const already = data[key].length - answer[`${key}From`];
    if (already >= 0) data[key].push(...answer[key].slice(already));
    camera.have[key] = data[key].length;
  }
  if (answer.now >= data.now) Object.assign(data, { now: answer.now, code: answer.code, rate: answer.rate, at: performance.now() });
  Object.assign(data, { state: answer.state, error: answer.error });
}

async function connect() {
  okSince = null;
  data = blank();
  camera.pause();
  await sleep(200);
  const answer = await post('/api/start').catch(() => null);
  if (!answer) return trouble('closed');
  data = { ...blank(), run: answer.run, state: answer.state, error: answer.error };
  camera.start();
}

async function reconnect() {
  const { error } = data;
  camera.pause();
  data = { ...blank(), run: data.run };
  if (!AGAIN[error] || ++reconnects > TRIES) return trouble(TROUBLE[error] ? error : 'other');
  if (stage !== 'verdict' && stage !== 'ask') { show('place'); direct(AGAIN[error], 'Connecting again. This takes a few seconds.'); }
  const mine = camera;
  await sleep(1500 * reconnects);
  if (mine === camera && stage !== 'trouble' && stage !== 'over') await connect();
}

function trouble(kind) {
  camera?.pause();
  hush();
  round = null;
  [$('troubleTitle').textContent, $('troubleNote').textContent] = TROUBLE[kind] ?? TROUBLE.other;
  show('trouble');
}

function direct(title, note = '') {
  if ($('direction').textContent !== title) $('direction').textContent = title;
  if ($('directionNote').textContent !== note) $('directionNote').textContent = note;
}

async function openCamera() {
  if (!('MediaStreamTrackProcessor' in window)) return trouble('browser');
  camera?.close();
  reconnects = 0;
  show('place');
  direct('Opening the camera');
  camera = new Camera({ video: $('preview'), onData, onLost: () => stage !== 'over' && trouble('lost') });
  const mine = camera;
  const slow = setTimeout(() => direct('Getting a clear picture', 'This can take fifteen seconds. The picture will flicker.'), 4500);
  try { await mine.open(); } catch (e) { return trouble(e.name === 'NotAllowedError' ? 'blocked' : 'camera'); } finally { clearTimeout(slow); }
  if (mine !== camera) return;
  direct('Starting SmartSpectra', 'This takes about ten seconds.');
  await connect();
}

// ---- Rounds
function newGame() {
  level = 0;
  history = [];
  length = pickLength(ROUNDS[0], rand);
  after = introduce;
  introduce();
}

function introduce() {
  const { voice } = ROUNDS[level];
  $('roundName').textContent = `Round ${level + 1}`;
  $('readyTitle').textContent = voice ? 'This time, a voice counts too.' : 'Count each breath in.';
  $('readyNote').textContent = voice
    ? 'It hears your breathing and it lies about the number. Keep your own count, in your head.'
    : 'In your head, one for each breath in. Don\'t use your fingers. A tone starts you, a tone stops you, and then it asks how many.';
  show('ready');
}

function startRound() {
  broke = null; hidden = false; said = null; clicks = []; spoken = [];
  round = new Round({ length, from: Math.max(data.line[0]?.[0] ?? 0, clock() - (history.length ? 10 : 0)) });
  show('settle');
  wake();
  say('Sit still, and breathe normally.');   // also wakes the voice, whose first words can come out seconds late
}

function endRound(why = null) {
  broke = why;
  round.stopAt ??= clock();
  round.state = 'done';
  hush();
  stopTone();
  if (why) { finish(); return; }
  $('said').value = '';
  $('said').disabled = false;
  $('saidNote').textContent = 'Type your number and press Enter.';
  show('ask');
}

async function finish() {
  const mine = round;
  const { line } = mine.source;
  for (let i = 0; i < 25 && !broke && mine.source.state === 'running' && line.at(-1)[0] < mine.stopAt + TAIL; i++) await sleep(200);
  const counted = mine.result(line);
  const result = verdict(said, counted, broke);
  history.push({ level, length, said, n: counted.n, seconds: Math.round(mine.stopAt - mine.beginAt), kind: result.kind });
  if (check) {
    post('/api/note', JSON.stringify({ level, length, said, result, broke, counted: { ...counted, breaths: counted.breaths.map((b) => ({ t: b.t, top: b.top, sure: b.sure })) }, from: mine.from, beginAt: mine.beginAt, stopAt: mine.stopAt, clicks, spoken, camera: { fps: +camera.fps.toFixed(1), held: camera.held, light: camera.light } })).catch(() => {});
  }

  $('verdictTitle').textContent = result.title;
  $('verdictNote').textContent = result.note;
  $('replay').hidden = Boolean(broke) || !counted.n;
  if (!$('replay').hidden) {
    const last = spoken.at(-1);
    $('stripNote').textContent = [
      said < counted.low && result.kind !== 'void' ? `The camera reached ${said} before the marked part.` : '',
      counted.breaths.some((b) => !b.sure) ? 'An open circle is a breath it wasn\'t sure of.' : '',
      last ? `The last number the voice said was ${last.n}.` : '',
    ].filter(Boolean).join(' ');
  }
  const passed = result.kind === 'held', again = result.kind === 'draw' || result.kind === 'void';
  const more = passed && level < ROUNDS.length - 1;
  if (more) { level++; length = pickLength(ROUNDS[level], rand); }   // moved on now, so nothing after this can lose it
  after = again || more ? introduce : summary;
  $('next').textContent = again ? 'Same length again' : more ? 'Next round' : 'See your rounds';
  show('verdict');
  if (!$('replay').hidden) $('strip').replaceChildren(strip(line, counted, mine.beginAt, mine.stopAt, result.kind === 'void' ? null : said, $('strip').clientWidth || 1100));
}

function summary() {
  const held = history.filter((h) => h.kind === 'held').sort((a, b) => b.n - a.n)[0];
  $('overTitle').textContent = held ? `The longest round you held: ${held.n} breaths.` : 'You didn\'t hold a round this time.';
  $('rounds').replaceChildren(...history.map((h) => {
    const li = document.createElement('li');
    const left = document.createElement('span'), right = document.createElement('span');
    left.textContent = `Round ${h.level + 1}, ${h.seconds} seconds`;
    right.textContent = h.kind === 'void' ? 'Didn\'t count' : `You said ${h.said}, the camera ${h.n}`;
    li.append(left, right);
    return li;
  }));
  show('over');
}

// ---- Five times a second: look at the line and decide what happens next
function tick() {
  if (data.state === 'error') {
    if (stage === 'count') endRound('dropped');
    if (stage !== 'trouble' && stage !== 'consent' && stage !== 'over') reconnect();
    return;
  }
  if (data.state !== 'running') return;
  const placed = data.code === 'kOk';
  if (placed) { awaySince = null; okSince ??= clock(); } else { okSince = null; awaySince ??= clock(); }

  // The picture is brightened by a fixed amount. If the light has changed since, work it out again, but never during a round.
  if (data.code === 'kTooDark' && stage !== 'count' && clock() - awaySince > 2 && performance.now() - lifted > 5000) { lifted = performance.now(); camera.relift(); }

  if (stage === 'place') {
    if (!data.code) return direct('Looking for you');
    if (!placed) return direct(ADVICE[data.code] ?? 'Hold still.');
    direct('Good. Stay like that.');
    if (clock() - okSince >= IN_PLACE && data.line.length) { reconnects = 0; after(); }
    return;
  }

  if (stage === 'settle') {
    const recent = data.line.filter(([t]) => t > clock() - 20);
    if (recent.length > 20) $('tracePath').setAttribute('d', path(heights(data.line, recent[0][0], recent.at(-1)[0]), recent[0][0], recent.at(-1)[0], 900, 120));
    $('settleText').textContent = placed || clock() - awaySince < 1 ? 'Sit still and breathe normally.' : ADVICE[data.code] ?? 'Hold still.';
    if (!placed && clock() - awaySince > 1) round.from = clock();   // start watching again once they're back in place
    $('settleNote').textContent = clock() - round.from > 32 ? 'Still finding a steady rhythm. Keep still, with your hands in your lap.' : 'It\'s finding your breathing. Start counting at the tone.';
    if (round.step(data.line, clock()) === 'begin') {
      round.source = data;   // this round's own line, so a dropped connection can't take it away
      hidden = false;
      const mine = round;
      startTone();
      show('count');
      $('checkNote').hidden = !check;
      if (ROUNDS[level].voice) mislead({ rand, live: () => mine.live, on: () => round === mine && mine.state === 'counting', spoke: (n) => spoken.push({ t: +clock().toFixed(2), n, real: mine.live }) });
    }
    return;
  }

  if (stage === 'count') {
    const why = broken({ codes: data.codes, from: round.beginAt, to: clock(), error: null, hidden });
    if (why) return endRound(why);
    if (round.step(data.line, clock()) === 'stop') endRound();
  }
}

// ---- Buttons and keys
$('open').onclick = openCamera;
$('retry').onclick = openCamera;
$('start').onclick = startRound;
$('again').onclick = newGame;
$('next').onclick = () => after();
$('finish').onclick = async () => { camera?.close(); await post('/api/stop').catch(() => {}); camera = null; data = blank(); after = newGame; show('consent'); };
$('answer').onsubmit = (e) => {
  e.preventDefault();
  const value = $('said').value.trim();
  if (!/^\d{1,2}$/.test(value)) { $('saidNote').textContent = 'Type a number, like 9.'; return; }
  if ($('said').disabled) return;
  said = Number(value);
  $('said').disabled = true;
  $('saidNote').textContent = 'Checking.';
  finish();
};
document.addEventListener('visibilitychange', () => { if (document.hidden) hidden = true; });
addEventListener('pointerdown', () => { if (check && stage === 'count') clicks.push(+clock().toFixed(2)); });

fetch('/api/ready').then((r) => r.json()).then((ready) => { check = ready.check; if (!ready.hasKey) trouble('noKey'); }).catch(() => trouble('closed'));
setInterval(tick, 200);
