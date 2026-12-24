// The screens, in the order you meet them. The rules live in src/core, the SDK in src/presage.
import { PLAY, pack } from '../core/link.js';
import { Pair, VOICES, judge, trust } from '../core/pair.js';
import { Round, ROUNDS, broken, pickLength } from '../core/round.js';
import { challenge, verdict } from '../core/verdict.js';
import { rng, word } from '../core/voice.js';
import { ADVICE, TROUBLE } from './advice.js';
import { audience } from './audience.js';
import { Camera } from './camera.js';
import { put, ringing, solid } from './figures.js';
import { follow } from './follow.js';
import { recount } from './recount.js';
import { calm, ribbon } from './ribbon.js';
import { argue, canSpeak, hush, mislead, say, startTone, stopTone, tick as click, wake } from './sound.js';
import { heights, reveal, savePicture, strip } from './strip.js';

const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const post = (url, body) => fetch(url, { method: 'POST', body }).then((r) => r.json());
const SCREENS = ['consent', 'place', 'ready', 'settle', 'count', 'ask', 'which', 'verdict', 'over', 'trouble'];
const IN_PLACE = 5;      // seconds SmartSpectra must be happy with where you sit
const TAIL = 2.5;        // seconds of line we wait for after "Stop"
const TRIES = 4;         // reconnections before we say so
const AGAIN = { kNetworkError: 'The connection dropped.', stalled: 'The connection stopped answering.', kSustainedLowFrameRate: 'The camera slowed down.' };   // worth reconnecting for

let camera = null, stage = 'consent', check = false, seed = Date.now() % 4294967296;
let data = blank(), failures = 0, reconnects = 0, okSince = null, awaySince = null;
let level = 0, length = 0, round = null, history = [], broke = null, hidden = false, said = null, clicks = [], spoken = [];
let rand = rng(seed);
let pair = null, pick = null;   // the last round's two voices, and which one you believed
let fair = null;                // the fair test, if that's what this window is for: { next, done, of, result }
let after = newGame, lifted = 0;   // after: where to go once you're in place, or press Next
let band = null, live = follow(() => clock()), flatAt = null, stopOpening = () => {};

function blank() { return { run: 0, state: 'off', error: null, code: null, now: 0, rate: 0, line: [], codes: [], at: 0 }; }
const clock = () => data.now + (data.at ? (performance.now() - data.at) / 1000 : 0);   // seconds, on the camera's clock

function show(name) {
  stage = name;
  for (const id of SCREENS) $(id).hidden = id !== name;
  document.body.classList.toggle('busy', ['count', 'ask', 'which'].includes(name));
  if (name !== 'settle' && name !== 'count') stopBand();
  if (name !== 'consent') stopOpening();
  $('live').hidden = !['place', 'ready', 'settle', 'verdict'].includes(name) || data.state !== 'running';
  (document.querySelector(`#${name} [data-first]`) ?? document.querySelector(`#${name} button`) ?? document.querySelector(`#${name} input`))?.focus();
}

// ---- The breathing band. Live while it finds your breathing, then flat for the whole count.
function startBand() {
  stopBand();
  flatAt = null;
  live = follow(clock);
  $('liveBand').hidden = false;
  band = ribbon($('liveBand'), {
    perSecond: 30,
    still: calm(),
    now: live.now,
    height: (t) => {
      const flat = flatAt === null ? 0 : Math.min(1, (performance.now() - flatAt) / 1500);
      return live.height(t) * (1 - flat) + 0.5 * flat;
    },
  });
}
function stopBand() { band?.(); band = null; $('liveBand').hidden = true; }

/** Before the camera opens, the first screen moves with the recorded round. */
async function opening() {
  const round = await fetch('/web/round.json').then((r) => r.json()).catch(() => null);
  if (!round || stage !== 'consent') return;
  const zero = performance.now(), still = calm(), now = () => (still ? 14.6 : 6 + ((performance.now() - zero) / 1000) % (round.stop - 6));
  const stop = ribbon($('openingBand'), { height: heights(round.line, round.begin, round.stop), now, still, centre: 0.8 });
  const timer = setInterval(() => put($('openingSaid'), ringing, (round.voice.filter(([t]) => t <= now()).at(-1) ?? round.voice[0])[1]), 120);
  stopOpening = () => { stop(); clearInterval(timer); };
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
  if (!['ask', 'which', 'verdict'].includes(stage)) { show('place'); direct(AGAIN[error], 'Connecting again. This takes a few seconds.'); }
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

/** The three things that have to happen before a round. */
function steps(camera, signal, hold) {
  const all = [['stepCamera', camera], ['stepSignal', signal], ['stepHold', hold >= 1]], now = all.find(([, done]) => !done)?.[0];
  for (const [id, done] of all) { $(id).classList.toggle('done', done); $(id).classList.toggle('now', id === now); }
  $('holdBar').style.transform = `scaleX(${Math.min(1, hold)})`;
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
  steps(false, false, 0);
  camera = new Camera({ video: $('preview'), onData, onLost: () => stage !== 'over' && trouble('lost') });
  const mine = camera;
  const slow = setTimeout(() => direct('Getting a clear picture', 'This can take fifteen seconds. The picture will flicker.'), 4500);
  try { await mine.open(); } catch (e) { return trouble(e.name === 'NotAllowedError' ? 'blocked' : 'camera'); } finally { clearTimeout(slow); }
  if (mine !== camera) return;
  direct('Starting SmartSpectra', 'This takes about ten seconds.');
  steps(true, false, 0);
  await connect();
}

// ---- Rounds
function newGame() {
  level = 0;
  history = [];
  if (!fair) length = pickLength(ROUNDS[0], rand);
  after = introduce;
  introduce();
}

/** How many voices count in this round. */
const voices = () => (fair ? Number(fair.next.voice) : ROUNDS[level].voices);

const BRIEF = [
  ['Count each breath in.', 'In your head, one for each breath in. Don\'t use your fingers. A tone starts you, a tone stops you, and then it asks how many.'],
  ['This time, a voice counts too.', 'It follows your breathing and it lies about the number. Keep your own count, in your head.'],
  ['Two voices.\nOne tells the truth.', 'Both start with your real count. Then one of them drifts away from it. You\'ll be asked how many, and which voice to believe.'],
];

function introduce() {
  if (fair) return introduceFair();
  $('roundName').textContent = `Round ${level + 1}`;
  put($('readyNumber'), voices() ? ringing : solid, level + 1);
  $('track').replaceChildren(...['Quiet', 'One voice, lying', 'Two voices, one honest'].map((words, i) => {
    const li = document.createElement('li'), button = Object.assign(document.createElement('button'), { type: 'button', textContent: words, onclick: () => { level = i; length = pickLength(ROUNDS[i], rand); introduce(); } });
    if (i === level) button.setAttribute('aria-current', 'step');
    li.className = i === level ? 'now' : history.some((h) => h.level === i && h.kind === 'held') ? 'done' : '';
    li.append(button);
    return li;
  }));
  $('seenLabel').hidden = !voices();
  $('seenText').textContent = voices() > 1 ? 'Show the voices\' numbers as well' : 'Show the voice\'s numbers as well';
  if (!canSpeak()) $('seen').checked = $('seen').disabled = true;   // no voice on this computer, so the numbers have to be seen
  [$('readyTitle').textContent, $('readyNote').textContent] = BRIEF[voices()];
  show('ready');
}

/** The fair test never says what's coming, or how a round went, until the last one is played. */
function introduceFair(saved = '') {
  if (!fair.next) return fairOver();
  length = fair.next.length;
  $('roundName').textContent = `Fair test, round ${fair.done + 1} of ${fair.of}`;
  put($('readyNumber'), solid, fair.done + 1);
  $('track').hidden = $('seenLabel').hidden = $('watching').hidden = true;
  $('pause').hidden = !fair.done;
  $('readyTitle').textContent = 'Count each breath in.';
  $('readyNote').textContent = `${saved}There may be a voice, and there may not. If there is, it's lying. You'll see how you did after the last round.`;
  show('ready');
}

function fairOver() {
  const { quiet, voice, p, answer } = fair.result;
  $('overTitle').textContent = { 'no difference shown': 'This test doesn\'t show that the voice made a difference.', 'more miscounting with the voice': 'You miscounted more with the voice.', 'less miscounting with the voice': 'You miscounted less with the voice.' }[answer];
  const times = Math.round(p * 100);
  $('overNote').textContent = `Quiet: ${quiet.out} breaths out over ${quiet.rounds} rounds. With the voice: ${voice.out} over ${voice.rounds}. If the voice did nothing, a gap this big would turn up ${times > 1 ? `about ${times} times` : 'about once, or less,'} in 100.`;
  $('rounds').hidden = $('again').hidden = true;
  show('over');
}

function startRound() {
  if (fair && !fair.next) return;
  broke = null; hidden = false; said = null; pick = null; clicks = []; spoken = [];
  pair = voices() > 1 ? new Pair({ rand, length }) : null;
  round = new Round({ length, from: Math.max(data.line[0]?.[0] ?? 0, clock() - (history.length ? 10 : 0)) });
  show('settle');
  startBand();
  wake();
  // This also wakes the voices, whose first words can come out seconds late.
  say('Sit still, and breathe normally.', pair && 'high').then(() => { if (pair && stage === 'settle') say('One of us will tell you the truth.', 'low'); });
}

function endRound(why = null) {
  broke = why;
  round.stopAt ??= clock();
  round.state = 'done';
  hush();
  stopTone();
  if (why) { finish(); return; }
  $('said').value = '';
  put($('typed'), solid, '');
  $('said').disabled = false;
  $('saidNote').textContent = 'Type your number and press Enter.';
  show('ask');
}

/** The last round's second question. Each voice's last number is there to compare with your own. */
function askWhich() {
  for (const who of VOICES) put($(who === 'high' ? 'whichHigh' : 'whichLow'), ringing, spoken.filter((s) => s.who === who).at(-1)?.n ?? null);
  show('which');
}

async function finish() {
  const mine = round;
  const { line } = mine.source;
  for (let i = 0; i < 25 && !broke && mine.source.state === 'running' && line.at(-1)[0] < mine.stopAt + TAIL; i++) await sleep(200);
  const counted = mine.counted = mine.result(line);
  if (fair) {
    fair = await post('/api/fair', JSON.stringify({ said, broke, counted: { n: counted.n, low: counted.low, high: counted.high, void: counted.void }, seconds: Math.round(mine.stopAt - mine.beginAt) })).catch(() => null);
    if (!fair) return trouble('closed');
    history.push({});
    return introduceFair(broke || counted.void ? 'That round doesn\'t count, so it comes round again at the end. ' : 'Saved. ');
  }
  const judged = pair && judge(pair, spoken, counted.breaths), place = { level, length };
  history.push({});
  conclude(counted);
  if (check) {
    const { result } = history.at(-1);
    post('/api/note', JSON.stringify({ ...place, said, result, broke, pick, honest: pair?.honest ?? null, judged, counted: { ...counted, breaths: counted.breaths.map((b) => ({ t: b.t, top: b.top, sure: b.sure })) }, from: mine.from, beginAt: mine.beginAt, stopAt: mine.stopAt, clicks, spoken, camera: { fps: +camera.fps.toFixed(1), held: camera.held, light: camera.light } })).catch(() => {});
  }
  show('verdict');
  if ($('replay').hidden) return;
  const box = $('verdict');
  box.classList.add('printing');   // first, so the strip doesn't say who was honest until the recount is over
  const printed = print(counted);
  await recount(printed, { from: mine.beginAt, to: mine.stopAt, tops: counted.breaths.map((b) => b.top), count: (n) => { put($('scoreCamera'), solid, n); if (n) click(n > said); } });
  box.classList.remove('printing');
  if (judged?.stands) reveal(printed, judged.honest);
  if (stage === 'verdict') $('next').focus();
  scoreCamera(counted);
  if (round === mine && stage === 'verdict') offer(counted);

  /** Everything that follows from a count: the words, the record, and where Next goes. Runs again if you change it. */
  function conclude(now, changed = null) {
    const result = verdict(said, now, broke), last = spoken.at(-1);
    ({ level, length } = place);
    history[history.length - 1] = { level, length, said, n: now.n, seconds: Math.round(mine.stopAt - mine.beginAt), kind: result.kind, result, changed, trusted: judged?.stands && pick && result.kind !== 'void' ? pick === judged.honest : null, strip: broke || !counted.n ? null : () => strip(line, now, mine.beginAt, mine.stopAt, { said: result.kind === 'void' ? null : said, small: true, width: 780 }) };
    const scored = result.kind !== 'void';
    $('verdictTitle').textContent = result.title;
    $('verdictTitle').classList.toggle('unseen', scored);
    $('verdictNote').textContent = judged && scored ? `${result.note} ${trust(pick, judged)}` : result.note;
    $('score').hidden = !scored;
    $('cameraLabel').textContent = changed ? 'With your change' : 'The camera counted';
    $('voiceScore').hidden = !last || Boolean(pair);
    for (const who of VOICES) {
      const id = who === 'high' ? 'scoreHigh' : 'scoreLow';
      $(id).parentElement.hidden = !judged;
      if (judged) put($(id), judged.stands && who === judged.honest ? solid : ringing, Math.abs(judged[who]));
    }
    put($('scoreYou'), solid, said);
    put($('scoreVoice'), ringing, last?.n ?? null);
    $('replay').hidden = $('save').hidden = Boolean(broke) || !counted.n;
    $('send').hidden = !scored;
    $('send').onclick = () => offerLink(pack({ height: heights(line, mine.beginAt, mine.stopAt), from: mine.beginAt, to: mine.stopAt, counted, said }), Math.round(mine.stopAt - mine.beginAt));
    $('challenge').replaceChildren();
    $('stripNote').textContent = [
      said < now.low && scored ? 'The dark part is everything after your number.' : '',
      now.breaths.some((b) => !b.sure) ? 'An open circle is a breath it wasn\'t sure of.' : '',
      judged?.stands ? `Under the line, the higher voice is on top. Black is the honest voice, and red is the other.` : last ? 'Red is what was said, and when.' : '',
    ].filter(Boolean).join(' ');
    const again = result.kind === 'draw' || result.kind === 'void', more = result.kind === 'held' && level < ROUNDS.length - 1;
    if (more) { level++; length = pickLength(ROUNDS[level], rand); }   // moved on now, so nothing after this can lose it
    after = again || more ? introduce : summary;
    $('next').textContent = again ? 'Same length again' : more ? 'Next round' : 'See your rounds';
  }

  function print(now, struck = null) {
    const printed = strip(line, now, mine.beginAt, mine.stopAt, { said: history.at(-1).kind === 'void' ? null : said, voice: spoken.map((s) => [s.t, s.n, s.who]), width: $('strip').clientWidth || 1100, tall: innerHeight * 0.17, struck });
    $('strip').replaceChildren(printed);
    if (judged?.stands && !$('verdict').classList.contains('printing') && stage === 'verdict') reveal(printed, judged.honest);
    $('save').onclick = () => savePicture(printed, $('verdictTitle').textContent);
    return printed;
  }

  function scoreCamera(now) { put($('scoreCamera'), solid, now.low === now.high ? now.n : `${now.low}-${now.high}`); }

  /** You know your own breathing, so you can overrule the camera once: strike out a breath, or say it missed one. */
  function offer(now) {
    if (history.at(-1).kind === 'void') return;
    const make = (text, press) => Object.assign(document.createElement('button'), { className: 'link', type: 'button', textContent: text, onclick: press });
    const change = (what, words) => {
      const next = challenge(counted, what);
      conclude(next, words);
      print(next, counted.breaths[what.strike] ?? null);
      scoreCamera(next);
      const undo = make('Undo', () => { conclude(counted); print(counted); scoreCamera(counted); offer(counted); });
      $('challenge').replaceChildren(`${words} `, undo);
      undo.focus();
    };
    $('challenge').replaceChildren('Disagree? You get one change. Press a breath that wasn\'t one, or ', make('say it missed one', () => change({ missed: true }, 'You added one breath.')), '.');
    for (const g of $('strip').querySelectorAll('.breath')) {
      const i = Number(g.dataset.breath), press = () => change({ strike: i }, `You struck out breath ${i + 1}.`);
      for (const [k, v] of Object.entries({ role: 'button', tabindex: 0, 'aria-label': `Strike out breath ${i + 1}` })) g.setAttribute(k, v);
      g.onclick = press;
      g.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); press(); } };
    }
  }
}

/** A link holds the whole round. It's only made when you ask for it, and this program doesn't send it anywhere. */
function offerLink(round, seconds) {
  $('linkWhat').textContent = `It holds your breathing line for these ${seconds} seconds, the breaths the camera counted, and your answer. No picture, no name, no date.`;
  $('linkMade').hidden = true;
  $('linkMake').hidden = false;
  $('linkMake').onclick = async () => {
    $('linkText').value = PLAY + round;
    $('linkMade').hidden = false;
    $('linkMake').hidden = true;
    $('linkText').select();
    $('linkNote').textContent = await navigator.clipboard.writeText(PLAY + round).then(() => 'Copied. Paste it wherever you like.', () => 'Copy it from the box.');
  };
  $('linkBox').showModal();
}

function summary() {
  const held = history.filter((h) => h.kind === 'held').sort((a, b) => b.n - a.n)[0];
  const chose = history.findLast((h) => typeof h.trusted === 'boolean');
  $('overNote').textContent = chose ? `With two voices, you believed the ${chose.trusted ? 'honest' : 'wrong'} one.` : '';
  $('overTitle').textContent = held ? `The longest round you held: ${held.n} breaths.` : 'You didn\'t hold a round this time.';
  $('rounds').replaceChildren(...history.map((h) => {
    const li = document.createElement('li'), name = document.createElement('div'), words = document.createElement('span'), title = document.createElement('b');
    title.textContent = `Round ${h.level + 1}`;
    name.append(title, `${h.seconds} seconds`);
    words.textContent = h.kind === 'void' ? 'Didn\'t count' : `You said ${h.said}, the camera ${h.n}${h.changed ? ' with your change' : ''}`;
    li.append(name, h.strip?.() ?? document.createElement('div'), words);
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
    const held = placed ? (clock() - okSince) / IN_PLACE : 0;
    steps(true, data.line.length > 0, held);
    if (!data.code) return direct('Looking for you');
    if (!placed) return direct(ADVICE[data.code] ?? 'Hold still.');
    direct('Good. Stay like that.');
    if (clock() - okSince >= IN_PLACE && data.line.length) { reconnects = 0; after(); }
    return;
  }

  if (stage === 'settle') {
    live.take(data.line);
    $('settleText').textContent = placed || clock() - awaySince < 1 ? 'Sit still and breathe normally.' : ADVICE[data.code] ?? 'Hold still.';
    if (!placed && clock() - awaySince > 1) round.from = clock();   // start watching again once they're back in place
    $('settleNote').textContent = clock() - round.from > 32 ? 'Still finding a steady rhythm. Keep still, with your hands in your lap.' : 'It\'s finding your breathing. Start counting at the tone.';
    if (round.step(data.line, clock()) === 'begin') {
      round.source = data;   // this round's own line, so a dropped connection can't take it away
      hidden = false;
      const mine = round;
      startTone();
      show('count');
      flatAt = performance.now();
      setTimeout(() => { if (round === mine && stage === 'count') band?.(); }, 2000);   // flat now, so stop drawing
      put($('spoken'), ringing, null);
      $('checkNote').hidden = !check;
      const talk = {
        live: () => mine.live,
        on: () => round === mine && mine.state === 'counting',
        spoke: (n, who = null) => spoken.push({ t: +clock().toFixed(2), n, real: mine.live, ...(who ? { who, upTo: mine.tops.at(-1) } : {}) }),
        speak: async (n, who = null) => {
          if (!$('seen').checked || fair) return say(word(n), who);
          $('spoken').dataset.who = who ?? '';
          put($('spoken'), ringing, n);
          await Promise.all([say(word(n), who), sleep(700)]);
          put($('spoken'), ringing, null);
        },
      };
      if (pair) argue({ pair, ...talk }); else if (voices()) mislead({ rand, ...talk });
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
$('open').disabled = false;   // off until now, so a press on a slow computer is never lost
$('retry').onclick = openCamera;
$('start').onclick = startRound;
$('again').onclick = newGame;
$('next').onclick = () => after();
$('pause').onclick = $('finish').onclick = async () => { camera?.close(); await post('/api/stop').catch(() => {}); camera = null; data = blank(); after = newGame; show('consent'); opening(); };
$('said').oninput = () => put($('typed'), solid, $('said').value.replace(/\D/g, ''));
$('answer').onsubmit = (e) => {
  e.preventDefault();
  const value = $('said').value.trim();
  if (!/^\d{1,2}$/.test(value)) { $('saidNote').textContent = 'Type a number, like 9.'; return; }
  if ($('said').disabled) return;
  said = Number(value);
  $('said').disabled = true;
  if (pair) return askWhich();
  $('saidNote').textContent = 'Checking.';
  finish();
};
for (const button of document.querySelectorAll('#which [data-who]')) button.onclick = () => { if (stage !== 'which' || pick) return; pick = button.dataset.who; finish(); };
$('watching').onclick = () => {
  const half = Math.round(screen.availWidth / 2);
  window.open('/app/viewer.html', 'viewer', `popup,left=${screen.availLeft + half},top=${screen.availTop},width=${half},height=${screen.availHeight}`);
};
$('linkClose').onclick = () => $('linkBox').close();
document.addEventListener('visibilitychange', () => { if (document.hidden) hidden = true; });
addEventListener('pointerdown', () => { if (check && stage === 'count') clicks.push(+clock().toFixed(2)); });

fetch('/api/ready').then((r) => r.json()).then((ready) => { check = ready.check; fair = ready.fair; if (!ready.hasKey) trouble('noKey'); else opening(); }).catch(() => trouble('closed'));

// ---- The viewer's screen, if it's open: everything you can't see while you count
const tell = audience();
const watched = () => {
  const at = clock(), last = history.at(-1);
  return {
    stage, voices: fair ? 0 : pair ? 2 : spoken.length || ['settle', 'count'].includes(stage) ? voices() : 0, running: data.state === 'running', at,
    line: data.line.filter(([t]) => t > at - 30), from: round?.beginAt ?? null, to: round?.stopAt ?? null, live: round?.live ?? 0, tops: round?.tops ?? [],
    spoken: spoken.slice(-16), honest: pair?.honest ?? null, said, pick, counted: stage === 'verdict' && last ? last.n : null, title: stage === 'verdict' ? last?.result?.title ?? null : null,
  };
};
setInterval(() => { tick(); if (!fair) tell(watched); }, 200);
