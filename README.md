# Lost count

**Count your own breaths while a voice counts them wrong. Your webcam knows the real number.**

**[Play a recorded round in your browser](https://s70239176-ctrl.github.io/lost-count/)** · [Judge's guide](docs/judges.md) · [Can the camera count?](evidence/README.md)

![Eighteen seconds of a real round. Lines rise and fall with one person's breathing while a voice says 14 and the camera's hidden count is 13. Then the recount: you said 15, the camera counted 17.](docs/images/demo.svg)

*A real round, played on 23 December 2026. These are the numbers the voice said, and the answer the player gave.*

You sit still and count each breath in, in your head. A voice counts too. Each time it speaks it starts one to three away from the truth, because it's following your live breathing. At a point you can't predict, a tone stops you and the app asks how many. Then it counts again in front of you, printing your breathing breath by breath, like a photo finish. If you missed any, it carries on past your number.

An entry for the [DEV × Presage SmartSpectra SDK Challenge, Round Two](https://dev.to/challenges/presage-2026-12-09).

## Play with no camera and no key

Open the [web page](https://s70239176-ctrl.github.io/lost-count/), or run it yourself:

```
git clone https://github.com/s70239176-ctrl/lost-count.git
cd lost-count
npm install
npm run web
```

You count 17 real breaths. The person breathing said 15.

## Play live, with your own breathing

You need a webcam, Node 22 or newer, Edge or Chrome, and a SmartSpectra key from [physiology.presagetech.com](https://physiology.presagetech.com).

1. Copy `.env.example` to `.env` and add your key.
2. Run `npm start`, read the first screen, and agree to open the camera.
3. Sit back until the picture reaches your lower ribs, with a light in front of you. The app tells you what to change.
4. Press **Start**. Count at the first tone, stop at the second, and type your number.

If something goes wrong, see [setup and problems](docs/setup.md).

| | |
|---|---|
| ![The first screen says what the camera reads, what stays on the computer and what goes out.](docs/images/consent.png) | ![Upright lines rise and fall across the whole window under the words: Sit still and breathe normally.](docs/images/settle.png) |
| **Before the camera opens.** What it reads, what stays, what goes out | **Finding your breathing.** The lines move as your chest does |
| ![The lines are flat and still. A large red number shows what the voice is saying.](docs/images/count.png) | ![You said 11. The camera counted 13. The part of the strip after breath 11 is black, with breaths 12 and 13 in white.](docs/images/verdict.png) |
| **Counting.** The lines go flat, so the screen gives nothing away. The voice's numbers can be shown as well as said | **The verdict.** The strip turns black after your number. Red is what the voice said, and when |

*Screens from the app's own test, which uses a made-up breathing signal.*

## How it uses SmartSpectra

| Signal | What it does here |
|---|---|
| **Chest breathing trace** (`CHEST_BREATHING`) | Counts your breaths, aims the voice, starts and stops each round while you breathe out, moves the lines on screen, and prints the strip |
| **Validation status** | Tells you how to sit. Voids the round if you move or leave the picture |
| **Processing status and errors** | Holds the round until readings arrive. Reconnects by itself if the connection drops |

Take the trace away and there's no game: nothing to aim the voice, stop the round or settle the answer. Every SDK call is in one file, [`src/presage/session.js`](src/presage/session.js). What we learned about the SDK is in [docs/smartspectra.md](docs/smartspectra.md).

## Can the camera count?

It was checked against mouse clicks, one on every breath in, with the pass marks written down before filming.

| | Rounds | Refused as unsure | Within one of the clicks | Exact |
|---|---|---|---|---|
| Filmed, used to build the breath finder | 8 | 2 | 6 of 6 | 6 of 6 |
| Filmed, opened only after it was finished | 7 | 0 | 7 of 7 | 5 of 7 |
| Live, in the app | 6 | 2 | 4 of 4 | 2 of 4 |

That's one person, sitting still, on one laptop. It isn't proof that it works for you. Being one out is a draw in this game, because the camera can be one out too. And if you think it got a breath wrong, you get one change a round. [How it was tested, and what it doesn't show](evidence/README.md).

## Find your way around

```
src/presage/    every SmartSpectra call
src/core/       the rules: finding breaths, the round, the voice, the verdict
src/app/        the screens, the camera, the sound, the numerals and the strip
src/server.js   the small local program between the page and the SDK
web/            the recorded round, playable without a camera
evidence/       how the camera's count was tested, and the results
test/           unit tests, and whole rounds in a hidden browser
docs/           how it works, SDK notes, privacy, decisions, setup
```

| Command | What it does |
|---|---|
| `npm start` | The app |
| `npm run web` | The recorded round |
| `npm test` | Rules, breath finder, session and local program |
| `npm run test:app` | Whole rounds with a made-up webcam and SDK, including a dropped connection |
| `npm run test:web` | The recorded round at laptop and phone size |
| `npm run evidence` | Recounts the published round and prints the results |

No test needs a key, a camera or the internet.

## Consent and data

A plain screen says what is read, what stays and what goes out, before the camera opens. Your picture and breathing line stay in this computer's memory and are gone when you close the app. Presage's software contacts Presage to check the key and count its use, and its optional reports are switched off. [All of it, in detail](docs/privacy.md).

It's a game. It doesn't measure your health, and it says nothing about what a slip means.

## Not done yet

- The voice is your computer's own. Recorded numbers will replace it.
- Nobody but its maker has played it live.

## Credit

[Feltbeat](https://dev.to/soumyadeepdey/feltbeat-count-your-own-heartbeats-while-a-webcam-keeps-the-real-number-to-itself-553b), from Round One, had you count your own heartbeats while the webcam kept its number hidden. Lost count uses breaths, and adds a voice that follows them and gets the number wrong.

Made by Ernest Amachree. [MIT licence](LICENSE). The SmartSpectra SDK has its own.
