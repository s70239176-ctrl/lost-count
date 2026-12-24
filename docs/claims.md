# Every claim and its proof

Each claim made in the README, the video and the DEV post, with the code behind it and how to check it. **Test** means `npm test` checks it, with no key and no camera. **Measured** means it comes from a recording or a live run, and you'd need your own to repeat it.

## What it does

| Claim | Code | Proof |
|---|---|---|
| It asks SmartSpectra for one signal, the chest breathing trace | [`CHEST_BREATHING`](../src/presage/session.js#L40) | Test: "asks for the chest line only, with usage reports off" |
| The lying voice starts one to three away from your live count, and never on it | [`phrase`](../src/core/voice.js#L25) | Test: "the voice climbs, starts one to three away, and never starts on the real number" |
| Of the two voices, one always gives the camera's count and the other ends away from it | [`number`](../src/core/pair.js#L45) | Test: "one voice always gives the real count, and the other always ends away from it" |
| Nothing but the numbers gives the liar away | [`Pair`](../src/core/pair.js#L18) | Test, over thousands of made-up rounds. Not tried on listeners |
| A round starts and stops as you breathe out | [`'begin'`](../src/core/round.js#L52), [`'stop'`](../src/core/round.js#L60) | Test: "a round begins and stops as you breathe out, and counts exactly" |
| Moving or leaving the picture voids the round | [`broken`](../src/core/round.js#L95) | Test: "moving, losing you, dropping out or hiding the window voids a round" |
| One unsure breath gives a range, and two void the round | [`doubts`](../src/core/round.js#L76) | Test: "one doubt gives a range, two void the round" |
| You can overrule the camera once a round | [`challenge`](../src/core/verdict.js#L35) | Test: "one change a round" |
| It reconnects by itself if the connection drops | [`reconnect`](../src/app/app.js#L102) | `npm run test:app` plays a round where it does |
| A sent round needs no server. The link holds no picture, name or date | [`link.js`](../src/core/link.js) | Test: "it holds no date and no name", and `npm run test:web` opens one |

## How well it counts

| Claim | Proof |
|---|---|
| Within one breath on all 7 filmed rounds it had never seen, and on 14 of all 15. The other was three out, and refused. Eight of the 15 were used to build the breath finder | [Both filmed tables](../evidence/README.md#every-round). `npm run evidence` works the totals out from the published numbers |
| The pass marks were written before filming, and the second film was opened only after the breath finder was finished | [How it was done](../evidence/README.md#every-round). You have to take my word for the order, because the first public commit came after both |
| The published round counts to 17 from its breathing line | Test, and `npm run evidence` |
| The honest voice's last number was right in all 1,600 replayed games | Measured, on the maker's own 16 rounds. [How, and its limits](../evidence/README.md#can-the-honest-voice-be-trusted). Those breathing lines aren't published, so this can't be recomputed here |

## Your data

| Claim | Code | Proof |
|---|---|---|
| Presage's optional usage reports are off | [`enableTelemetry`](../src/presage/session.js#L41) | Test: "asks for the chest line only, with usage reports off" |
| The local program only answers this computer | [`server.js`](../src/server.js) | Test: "the local program only answers this computer, and never serves other files" |
| Reading film sent about as much as the laptop sends when idle, far too little to be the pictures | | Measured, twice, on one laptop: 6.6 KB a second against 6.4 idle, then 6.3 against 9.2. [The figures](privacy.md#what-was-measured) |

## What isn't claimed

- That the voice makes people lose count. [It hasn't been shown](../evidence/README.md#does-the-voice-make-you-lose-count).
- That the count is right for other people. Every number here comes from one person, the maker, on one laptop.
- Anything about your health.

## About the video

The round is live, in one take. The long middle part is sped up, and labelled. The viewer's screen was drawn afterwards by the game's own viewer page, from the numbers the game sent at the time. The sound recording broke off, so the voices and clicks were put back at the times the game's log gives. The narrator is a computer voice.
