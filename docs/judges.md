# Judge's guide

## If you have three minutes

1. [Play the recorded round](https://s70239176-ctrl.github.io/lost-count/). It takes under a minute, and works on a phone.
2. Watch the recount at the end. In the app, that's your own breathing.
3. Skim [`src/presage/session.js`](../src/presage/session.js), which holds every SmartSpectra call.

## If you have twenty

1. `npm install`, then `npm run evidence` and `npm test`. No key needed.
2. `npm run test:app` plays whole rounds in a hidden browser, including one where the connection drops.
3. Add a key and run `npm start` to play it live.
4. Read [what the tests don't show](../evidence/README.md#what-this-doesnt-show) and [what was tried and dropped](decisions.md).

## The criteria

| Criterion | What to look for | Where |
|---|---|---|
| **Use of underlying technology** | The live breathing trace aims the voice, picks the moments a round starts and stops, and settles the answer | [How it works](how-it-works.md), [`round.js`](../src/core/round.js), [`voice.js`](../src/core/voice.js) |
| | The camera's count was checked against clicks before the game relied on it, and the misses are published | [Evidence](../evidence/README.md) |
| | What the SDK did on a real laptop, including where it stopped | [SDK notes](smartspectra.md) |
| **Usability and user experience** | One instruction at a time while you get into place, and a list of what's left. The screen goes still while you count | [`app.js`](../src/app/app.js), [`advice.js`](../src/app/advice.js) |
| | You can overrule the camera once a round, and take it back | [Your one change](how-it-works.md#your-one-change) |
| | When it isn't sure, it gives a range or voids the round, and says why | [How it handles doubt](how-it-works.md#when-it-isnt-sure) |
| | It can be played without sound, by keyboard, and without a camera | [The web page](https://s70239176-ctrl.github.io/lost-count/) |
| **Originality and creativity** | A voice that listens to your body and lies to you about it | The first ten seconds of a voice round |
| | Its own numerals: solid for a count you can rely on, ringing for one you can't | [`figures.js`](../src/app/figures.js), [What you see](how-it-works.md#what-you-see) |

## The requirements

| Requirement | Where |
|---|---|
| A functional app using at least one live Presage signal | `npm start`. The signal is the chest breathing trace |
| Public repository with setup steps | [README](../README.md), [setup and problems](setup.md) |
| Consent and data handling | [Privacy](privacy.md), with [what we measured leaving the computer](privacy.md#what-we-measured), and the app's first screen |
| No diagnosis, medical decisions or covert monitoring | It never says what a slip means. A [test](../test/unit/round.test.js) checks the verdicts for health words |
| New work, made during the challenge | [Build log](decisions.md#build-log), from 22 December 2026 |
