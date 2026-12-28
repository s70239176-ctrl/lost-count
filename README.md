# Lost count: a game played on your own breathing

**Count your own breaths while a voice counts them wrong. Your webcam knows the real number.**

### [Watch the demo (2:18)](https://youtu.be/aHMlRyLMiiA) · [Play it now, with no camera or key](https://s70239176-ctrl.github.io/lost-count/web/#two) · [See the proof](evidence/README.md)

**The result:** within one breath on **all 7** filmed rounds it had never seen, and exact on 5. Counting the 8 it was built on, 14 of 15. The other was three out, and the app refused to call it. That's one person, on one laptop.

Built for the [DEV × Presage SmartSpectra SDK Challenge, Round Two](https://dev.to/challenges/presage-2026-12-09). Entered for **Best Overall Human-Sensing App** and **Best Game or Interactive Experience**.

![Eighteen seconds of a real round. Lines rise and fall with one person's breathing while a voice says 14 and the camera's hidden count is 13. Then the recount: you said 15, the camera counted 17.](docs/images/demo.svg)

*A real round, played on 23 December 2026, with the numbers the voice said and the answer the player gave.*

## Try it in 60 seconds

1. Open [the two voices](https://s70239176-ctrl.github.io/lost-count/web/#two) and press **Start, with sound**. It plays part of a real recorded round, a different part each time.
2. Count every rise, in your head. Two voices count too. Both start out right, then one drifts away.
3. Type your number, and say which voice told the truth.
4. You'll see the breathing printed back, breath by breath. The honest voice's numbers turn black. The liar's stay red.

To play on your own breathing, see [Play live](#play-live).

## Who it's for

Anyone at a laptop who's sure they can count to twenty, and a friend who wants to see them try.

If you lose count of your own breathing, there's nobody to ask. So the webcam is the referee. The friend can watch the hidden count on [the viewer's screen](docs/how-it-works.md#the-viewers-screen), or open a link afterwards and count *your* breaths.

## The screens

| **Before the camera opens.** What it reads, what stays, what goes out | **Finding your breathing.** The lines move as your chest does |
|---|---|
| ![The first screen says what the camera reads, what stays on the computer and what goes out.](docs/images/consent.png) | ![Upright lines rise and fall across the whole window under the words: Sit still and breathe normally.](docs/images/settle.png) |
| **Counting.** The lines go flat, so the screen gives nothing away. The voice's numbers can be shown as well as said | **The verdict.** The strip turns black after your number. Red is what the voice said, and when |
| ![The lines are flat and still. A large red number shows what the voice is saying.](docs/images/count.png) | ![You said 11. The camera counted 13. The part of the strip after breath 11 is black, with breaths 12 and 13 in white.](docs/images/verdict.png) |
| **Two voices.** Both start with your real count. One drifts away. Which do you believe? | **The viewer's screen.** What the player can't see: the live count, both voices, and who's lying |
| ![Which voice told the truth? The higher voice ended on 21 and the deeper voice on 17.](docs/images/which.png) | ![The camera's count is 12. The higher voice said 12 when it was 10, two too many. The deeper voice said 11, which was true.](docs/images/viewer.png) |

*Screens from the app's own test, which uses a made-up breathing signal.*

## How it uses SmartSpectra

The chest breathing trace ([`CHEST_BREATHING`](src/presage/session.js#L40)) is the only signal it asks for, and it runs the whole game. SmartSpectra gives a moving line, not a count, so the game has its own breath finder, [`breaths.js`](src/core/breaths.js), that turns the line into breaths.

| What SmartSpectra gives | What the game does with it | Without it | Code |
|---|---|---|---|
| **Breathing trace, live** | Aims the lying voice, one to three away from your live count | The voice is only random numbers | [`phrase`](src/core/voice.js#L25) |
| | Gives the honest voice the camera's live count | Nobody to believe | [`number`](src/core/pair.js#L45) |
| | Starts and stops the round as you breathe out | Half breaths to argue about | [`'begin'`](src/core/round.js#L52), [`'stop'`](src/core/round.js#L60) |
| | Settles the answer | Nothing to check you against | [`result`](src/core/round.js#L66), [`verdict`](src/core/verdict.js#L18) |
| **Validation status** | Tells you how to sit. Voids the round if you move or leave | Wrong counts that look right | [`validationStatus`](src/presage/session.js#L50), [`broken`](src/core/round.js#L95) |
| **Processing status, errors** | Waits until it's running. Reconnects if the connection drops | A frozen game | [`processingStatus`](src/presage/session.js#L47), [`reconnect`](src/app/app.js#L102) |

Every SDK call is in one file, [`src/presage/session.js`](src/presage/session.js).

## Can the camera count?

A game that corrects you has to be right first. So it was checked against mouse clicks, one on every breath in, with the pass marks written down before filming.

| | Rounds | Refused as unsure | Within one of the clicks | Exact |
|---|---|---|---|---|
| Filmed, used to build the breath finder | 8 | 2 | 6 of 6 | 6 of 6 |
| Filmed, opened only after it was finished | 7 | 0 | 7 of 7 | 5 of 7 |
| Live, in the app | 6 | 2 | 4 of 4 | 2 of 4 |

The live rounds are the first six, all from 23 December. Later ones, including the round in the video, aren't in the table. [Every round, and what this doesn't show](evidence/README.md).

## Judging criteria, and where to look

| Criterion | In the video | In the project |
|---|---|---|
| **Use of underlying technology** | [1:38](https://youtu.be/aHMlRyLMiiA?t=98), what the signal does. [1:52](https://youtu.be/aHMlRyLMiiA?t=112), how it was tested | [The table above](#how-it-uses-smartspectra), [evidence](evidence/README.md) |
| **Usability and user experience** | [0:45](https://youtu.be/aHMlRyLMiiA?t=45), a live round from start to verdict | [When it isn't sure](docs/how-it-works.md#when-it-isnt-sure), [your one change](docs/how-it-works.md#your-one-change) |
| **Originality and creativity** | [0:00](https://youtu.be/aHMlRyLMiiA), two voices, one lying | [Two voices](docs/how-it-works.md#two-voices), [sending a round](docs/how-it-works.md#sending-a-round) |

More detail is in the [judge's guide](docs/judges.md).

## Requirements

- [x] A working app using a live Presage signal: [`src/presage/session.js`](src/presage/session.js)
- [x] A public repository with setup steps: [Play live](#play-live)
- [x] Consent before the camera opens, and what happens to your data: [consent and data](docs/privacy.md)
- [x] No diagnosis, medical decisions or covert monitoring: [what it never does](docs/privacy.md#what-it-never-does)
- [x] New work, made during the challenge: [build log](docs/decisions.md#build-log)

## What it doesn't do yet

- **It hasn't been tested on other people.** Only its maker has played it live.
- **It hasn't shown that the voice makes you miscount.** A [fair test](evidence/fair-test.md) is built in, with its rules published before the first round. It has been started but not finished, so there's no result yet.
- **The voices are your computer's own**, so they sound different from one computer to the next.

## What's next

- Finish the fair test, and publish the result either way.
- Check the camera's count on more people, sitting in different rooms.
- Record one pair of voices, so every player hears the same two.

---

## Deep dive

[Every claim and its proof](docs/claims.md) · [How it works](docs/how-it-works.md) · [Notes on the SDK](docs/smartspectra.md) · [Consent and data](docs/privacy.md) · [What was tried and dropped](docs/decisions.md) · [Setup and problems](docs/setup.md)

### Play live

You need a webcam, Node 22 or newer, Edge or Chrome, and a SmartSpectra key from [physiology.presagetech.com](https://physiology.presagetech.com).

```
git clone https://github.com/s70239176-ctrl/lost-count.git
cd lost-count
npm install
```

1. Copy `.env.example` to `.env` and add your key.
2. Run `npm start`, read the first screen, and agree to open the camera.
3. Sit back until the picture reaches your lower ribs, with a light in front of you. The app tells you what to change.
4. Press **Start**. Count at the first tone, stop at the second, and type your number.

There are three rounds: quiet, one lying voice, and two voices with one honest. You can start with any of them. If something goes wrong, see [setup and problems](docs/setup.md).

### Find your way around

```
src/presage/    every SmartSpectra call
src/core/       the rules: finding breaths, the round, the voices, the verdict, links, the fair test
src/app/        the screens, the viewer's screen, the camera, the sound, the numerals and the strip
src/server.js   the small local program between the page and the SDK
web/            the recorded round, playable without a camera
evidence/       how the camera's count was tested, and the results
test/           unit tests, and whole rounds in a hidden browser
docs/           how it works, claims, SDK notes, privacy, decisions, setup
```

### Check it yourself

No test needs a key, a camera or the internet.

| Command | What it does |
|---|---|
| `npm run evidence` | Prints the results table, and counts the published round again from its breathing line |
| `npm test` | Rules, breath finder, links, session and local program |
| `npm run test:app` | Whole rounds with a made-up webcam and SDK, including two voices and a dropped connection |
| `npm run test:web` | The recorded round, two voices and links, at laptop and phone size |
| `npm run web` | The recorded round, on your own computer |
| `npm start` | The app, live. Needs a key |
| `npm run fair` | The fair test, live: 20 rounds, some quiet and some with the voice, in an order drawn by chance. Needs a key |

### Consent and data

A plain screen says what is read, what stays and what goes out, before the camera opens. Your picture and breathing line stay in this computer's memory and are gone when you close the app. A round only leaves if you make a link to it yourself. Presage's software contacts Presage to check the key and count its use, and its optional reports are switched off ([`enableTelemetry`](src/presage/session.js#L41)). [All of it, in detail](docs/privacy.md).

It's a game. It doesn't measure your health, and it says nothing about what a slip means.

### Licence

Made by Ernest Amachree. [MIT licence](LICENSE). The SmartSpectra SDK has its own.
