# Judge's guide

## If you have three minutes

1. [Watch the demo](https://youtu.be/aHMlRyLMiiA). It's 2:18, and the live round starts at [0:45](https://youtu.be/aHMlRyLMiiA?t=45).
2. [Play the two voices](https://s70239176-ctrl.github.io/lost-count/web/#two) in your browser. It takes under a minute, works on a phone, and uses a different part of the round each time. Watch the honest voice's numbers turn black at the end.
3. Skim [`src/presage/session.js`](../src/presage/session.js), which holds every SmartSpectra call.

## If you have twenty

1. `npm install`, then `npm run evidence` and `npm test`. No key needed.
2. `npm run test:app` plays whole rounds in a hidden browser, including one where the connection drops.
3. Add a key and run `npm start` to play it live.
4. Check [every claim and its proof](claims.md).
5. Read [what the tests don't show](../evidence/README.md#what-this-doesnt-show) and [what was tried and dropped](decisions.md).

## The criteria

| Criterion | What to look for | Where |
|---|---|---|
| **Use of underlying technology** | The live breathing trace aims one voice, gives the other its true count, picks the moments a round starts and stops, and settles the answer | [How it works](how-it-works.md), [`round.js`](../src/core/round.js), [`voice.js`](../src/core/voice.js), [`pair.js`](../src/core/pair.js) |
| | You can see all of that happen, live, on the viewer's screen | [The video, from 0:45](https://youtu.be/aHMlRyLMiiA?t=45), or **Open the viewer's screen** before any round |
| | The camera's count was checked against clicks before the game relied on it, and the misses are published | [Evidence](../evidence/README.md) |
| | A fair test of the idea itself, with its rules published first | [The fair test](../evidence/fair-test.md) |
| | What the SDK did on a real laptop, including where it stopped | [SDK notes](smartspectra.md) |
| **Usability and user experience** | One instruction at a time while you get into place, and a list of what's left. The screen goes still while you count | [`app.js`](../src/app/app.js), [`advice.js`](../src/app/advice.js) |
| | You can overrule the camera once a round, and take it back | [Your one change](how-it-works.md#your-one-change) |
| | When it isn't sure, it gives a range or voids the round, and says why | [How it handles doubt](how-it-works.md#when-it-isnt-sure) |
| | It can be played without sound, by keyboard, and without a camera | [The web page](https://s70239176-ctrl.github.io/lost-count/) |
| **Originality and creativity** | A voice that listens to your body and lies to you about it | Round 2 |
| | Two voices, one honest, and only your own count to tell them apart | [Round 3](how-it-works.md#two-voices), or [in your browser](https://s70239176-ctrl.github.io/lost-count/web/#two) |
| | A round you can send. It lives in the link, so it needs no server | [Sending a round](how-it-works.md#sending-a-round) |
| | Its own numerals: solid for a count you can rely on, ringing for one you can't | [`figures.js`](../src/app/figures.js), [What you see](how-it-works.md#what-you-see) |

## The requirements

| Requirement | Where |
|---|---|
| A functional app using at least one live Presage signal | `npm start`. The signal is the chest breathing trace |
| Public repository with setup steps | [README](../README.md), [setup and problems](setup.md) |
| Consent and data handling | [Privacy](privacy.md), with [what was measured leaving the computer](privacy.md#what-was-measured), and the app's first screen |
| No diagnosis, medical decisions or covert monitoring | It never says what a slip means. A [test](../test/unit/round.test.js) checks the verdicts for health words |
| New work, made during the challenge | [Build log](decisions.md#build-log), from 22 December 2026 |
