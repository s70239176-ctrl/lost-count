# Does the voice make you miscount? A fair test

**Status: rules fixed on 24 December 2026. Started on 28 December, not finished. No result yet.** The history of this file shows what was written before the first round.

In our first 15 rounds the voice looked as if it made one person slip more often. But there were twice as many voice rounds as quiet ones, each sitting opened with a quiet one, and a gap that size turns up about 41 times in 100 by luck. So this is a proper try.

## The rules

1. **Twenty rounds.** Ten lengths, from 12 to 16 breaths. Each length is played once quiet and once with the lying voice from round 2.
2. **The order is drawn by chance**, once, before the first round. The player isn't told what's coming or how long it will be.
3. **No results until the end.** After each answer the app only says "Saved".
4. **The measure** is how far the answer is from the camera's count, in breaths. An answer inside the camera's range counts as zero.
5. **A round the app refuses** is played again at the end, at the same length, with the same voice or quiet. How many were refused will be reported.
6. **It can be split over several sittings.** Nobody stops early because of how it's going, because nobody can see how it's going.

## The pass mark

We'll say the voice made a difference for this player only if a gap as big as the one we find, in either direction, would turn up **fewer than 5 times in 100** when the voice does nothing. That's worked out by trying every way of dealing the same results into two groups of ten.

Anything else gets reported as **"no difference shown"**. Either way, the result goes here.

## What it can and can't tell

- **It's one person, who made the game.** At best it says something about that player.
- **It could miss a real difference.** If the voice took slips from 2 rounds in 10 to 8 in 10, a test this size would notice about 8 times in 10. If it took them from 4 in 10 to 8 in 10, only about half the time.
- **The camera is the judge**, and it can be one out. It would have to be wrong more often in one kind of round than the other to tilt the result.
- **The player will hear the voice**, so they can't be kept from knowing which kind of round it is once it starts.

Run it with `npm run fair`. The rules are in [`src/core/fair.js`](../src/core/fair.js), and [tested](../test/unit/fair.test.js).
