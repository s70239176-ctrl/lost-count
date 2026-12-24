# What was tried, and what was dropped

| Tried | What happened | Now |
|---|---|---|
| **Face landmarks to spot movement** | Asking for them with the chest trace stopped SDK 3.5.0 on the test laptop | The chest trace alone. Movement comes from the SDK's `kExcessiveMotion` |
| **Counting while you move** | In a film of deliberate movement, one 30-second stretch in 19 was certain and wrong | Moving voids the round |
| **Leaving the camera on automatic**, with short resets when it slowed | Worked with a pretend camera. The real one slowed again after three resets | The shutter is held for the whole game. The picture is darker, and the frames are brightened before the SDK sees them |
| **A spoken "Begin"** | In the first live rounds the first click came 10 to 12 seconds later, probably because the computer's voice was slow to wake. Both rounds were voided | A tone starts and stops each round |
| **A new connection for every round** | Each start costs 4 to 20 seconds | One connection for the game, which repairs itself |
| **Counting a breath or not, with nothing in between** | One small breath vanished in one run of a film, with no warning | A near miss is a doubt, and gives a range |
| **Drawing the live line as readings arrive** | The page collects them five times a second. In a replay of the recorded round, the lines jumped by up to 28% of their travel | They run less than a second behind and ease each reading in. In the same replay the biggest step is 6% |
| **Starting to draw before the first reading** | The delay was worked out from nothing, so the live lines ran 13.7 seconds behind in a film of real breathing. They looked right, because breathing looks like breathing | It waits for a reading. The same film now runs 0.8 seconds behind |
| **One colour for "missed" and for the voice** | Red meant two things on the same strip | Red is only the voice. Missed breaths are black |
| **Checking a voice against the clock** | With quick breathing, the next breath had already begun by the time a number was spoken, so the honest voice looked one out | Each number is checked against the last breath the camera had finished counting |
| **Moving on only when you hold a round** | Someone who slipped in round 1 never heard the two voices | Any round can be picked at any time |
| **Sixteen rounds for the fair test** | Worked out first: it would miss even a big difference about one time in three | Twenty |
| **Electron** | A large download, and heavy for the test laptop | A small Node program and an ordinary browser window |

## Build log

| Date | What happened |
|---|---|
| 22 Dec 2026 | Idea chosen. Pass marks for the camera test written down before any filming |
| 23 Dec, early | First films, made in the dark, were too slow for the SDK. Kept only for the counting test |
| 23 Dec, evening | Fifteen filmed rounds, with a click on every breath in. Breath finder built on eight, frozen, then scored once on the other seven. The app written, and tested with a film and the real SDK |
| 23 Dec, night | Six live rounds in the finished app. Four faults found and fixed |
| 24 Dec 2026 | Web page and repository published. Then every screen redrawn, with the recount, the numerals and one change a round. Then the two voices, the viewer's screen, links, and the rules of the fair test |
