# Lost count

Count your own breaths while a voice counts them wrong. Your webcam knows the real number.

You sit still and count each breath in, in your head. A voice counts too, starting one to three away from the truth, because it's following your breathing live. At a point you can't predict, a tone stops you and the app asks how many. Then it shows your breathing as a numbered strip, with every breath after your number marked.

**[Play a recorded round in your browser](https://s70239176-ctrl.github.io/lost-count/)**. No camera, no key, nothing to install.

It's a game. It doesn't measure your health, and it says nothing about what a slip means.

## Run the recorded round yourself

```
npm install
npm run web
```

This plays one real round, recorded on 23 December 2026. The person breathing said 15. It was 17.

## Play it live

You need a computer with a webcam, Node 22 or newer, Edge or Chrome, internet, and a [Presage](https://physiology.presagetech.com) API key. So far it has only been tested on one Windows 11 laptop.

1. `npm install`
2. Copy `.env.example` to `.env` and put your key in it.
3. `npm start`

Sit back so the picture runs from the top of your head to your lower ribs, with a light in front of you.

## How it uses SmartSpectra

Every SDK call is in [`src/presage/session.js`](src/presage/session.js). The page opens the webcam and passes each frame to a small local program, which hands it to SmartSpectra with `sendFrame`. The app asks for one thing, the chest breathing trace, and that trace does four jobs:

- **Finds you.** SmartSpectra's own messages become directions, such as "Show more of your chest."
- **Aims the voice.** Each wrong number starts from your live count.
- **Starts and stops you** during a breath out, so there's no half breath to argue about.
- **Settles the answer.** [`src/core/breaths.js`](src/core/breaths.js) turns the trace into breaths.

## When it isn't sure

One doubtful breath gives a range, and any answer inside it stands. Two doubtful breaths void the round. So does moving, leaving the picture, hiding the window or losing the connection. Being one out is a draw, because the camera can be one out too.

## Consent and data

- A plain screen says what is read, what stays and what goes out, before the camera opens.
- Pictures and your breathing line stay in this computer's memory. They're gone when you close the app.
- Presage's software contacts Presage to check the key. Its usage reports are switched off (`enableTelemetry: false`).
- The local program answers only this computer.
- `node src/server.js --open --check` is for testing. It saves numbers from each round in `logs/`, never pictures.

## Tests

```
npm test            rules, breath finder, session and local program
npm run test:app    whole rounds with a made-up webcam and a made-up SmartSpectra
npm run test:web    the recorded round, at laptop and phone size
```

None of them need a key, a camera or the internet. The last two need Edge or Chrome.

## Credit

[Feltbeat](https://dev.to/soumyadeepdey/feltbeat-count-your-own-heartbeats-while-a-webcam-keeps-the-real-number-to-itself-553b), from the first round of this challenge, had you count your own heartbeats while the webcam kept its number hidden. Lost count uses breaths, and adds a voice that follows them and gets the number wrong.
