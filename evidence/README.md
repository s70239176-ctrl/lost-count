# Can the camera count?

A game that corrects you has to be right first. So before the app was built, the camera was tested against the person breathing.

**How the truth was counted:** a mouse click on every breath in, by the person breathing. The laptop sat on a table, and the mouse was used because pressing the laptop shakes its camera.

## The pass marks, written before filming

- Within one of the clicks in at least 14 of 15 filmed rounds.
- Never two or more out without saying it's unsure.
- At most 3 rounds refused.
- The second film stays unopened until the breath finder is finished. All seven of its rounds must be within one.

They were written on this laptop, not in public, so you have to take my word for the date. The first public commit came after the filming.

**It passed, with nothing to spare:** 14 of 15 within one, and 2 refused. The other round was 3 out, and the app had refused it.

## Every round

**Filmed.** The finder was built on the first film, then frozen and run once on the second.

| First film | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|
| Clicks | 15 | 15 | 10 | 9 | 9 | 19 | 13 | 12 |
| Camera | 14, refused | 15 | 10 | 9 | 9 | 16, refused | 13 | 12 |

| Second film | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
|---|---|---|---|---|---|---|---|
| Clicks | 23 | 12 | 8 | 21 | 14 | 22 | 9 |
| Camera | 23 | 13 | 8 | 21 | 14 | 21 | 9 |

In round 1 of the first film nothing was clicked for the first 28 seconds, so it's scored from the first click. That was decided from the clicks, before scoring.

**Live, in the finished app.** Counting in the head and clicking at the same time. These are the first six live rounds, all from 23 December. Later ones, including the round in the video, aren't in the table.

| Round | Voice | Clicks | Camera | Player said | What the app said |
|---|---|---|---|---|---|
| 1 | no | 13 | 11 (7 to 15) | 10 | Refused: too many breaths were hard to read |
| 2 | no | 10 | 11 (11 to 13) | 10 | Refused, for the same reason (two long pauses) |
| 3 | no | 11 | 11 | 11 | Held |
| 4 | yes | 18 | 17 (17 to 18) | 18 | Held |
| 5 | yes | 18 | 17 | 18 | Draw |
| 6 | yes | 17 | 17 | 15 | "You missed two" |

Round 6 is the one you can [play in your browser](https://s70239176-ctrl.github.io/lost-count/).

## Does the voice make you lose count?

**That hasn't been shown.** In an earlier set of 15 rounds, one person was two or more out in 8 of 10 rounds with the voice, and in 2 of 5 without it. A gap that size turns up about 41 times in 100 even if the voice does nothing. Counting your own breaths is hard by itself.

So there's a [fair test](fair-test.md) built into the app: same lengths, quiet or with the voice, in an order drawn by chance. Its rules were published before the first round was played.

## Can the honest voice be trusted?

In round 3 one voice gives the camera's count while you breathe. A live count can be wrong for a moment even when the final one is right, so I played back my own 16 rounds that stood, breath by breath, as the camera saw them.

- Spoken at once, 4 of 215 numbers were wrong. After waiting 0.6 seconds, 2 of 207 were.
- With the full rules, over 1,600 made-up games on those 16 rounds, the honest voice's last number was right every time.

Sixteen rounds stood here, and 17 in the tables above. The finished app also doubts a breath that's under way at the start or stop tone. The filmed tables were scored without that rule. With it, the second film's round 6 is refused too.

When the honest voice is wrong, the app says so and doesn't count your choice of voice. These rounds are all one person's, and they were also used to choose the 0.6 seconds.

## What this doesn't show

- That it works for other people. This is one person, the maker, on one laptop.
- That it works while you move or talk. Moving voids the round.
- That each breath is matched perfectly. In the second film, 106 of 109 clicks had a camera breath within 1.6 seconds, and the camera found 3 extra.
- That the clicks are perfect. People can miss a click, or click twice.

## Check it yourself

`npm run evidence` works the summary out from [`results.json`](results.json), and finds the breaths in the published round again from its line. The other breathing lines aren't published, because they're recordings of a person's body. So the other counts can be read here, but not recomputed.
