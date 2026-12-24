# How it works

![Webcam frames go through the page and a local program to the SmartSpectra SDK, which returns the chest trace. The breath finder uses it to aim the voice, start and stop the round, and settle the verdict against your answer.](images/flow.svg)

SmartSpectra has no browser version, so the page opens the camera and a small Node program runs the SDK. The program answers only this computer.

## A round

1. **Settle.** At least 20 seconds, until the finder is sure of four breaths in a row. This is how it learns what a normal breath looks like for you.
2. **Start.** A tone plays as you breathe out, so there's no half breath to argue about.
3. **Count.** You count in your head. In round 2 a voice counts too, and lies. In round 3 there are two, and one is honest.
4. **Stop.** After a number of breaths chosen in advance, and again as you breathe out. Round 1 is 8 to 11 breaths, round 2 is 13 to 17, round 3 is 20 to 25. You're never told. You can pick any round.
5. **Answer.** In round 3 you also say which voice to believe. The app waits two and a half more seconds of breathing before it settles the number.
6. **Recount.** The strip prints from the start, the camera's count climbs with it, and it stops for a moment at your number. If you missed any, it carries on, in black. Press any key to skip to the end.

| Your answer | Result |
|---|---|
| The same | You held it, and move on |
| One out | A draw. Same length again, because the camera can be one out too |
| Two or more out | You're told how many, and the strip marks every breath after your number |

It marks the breaths *after* your number because it knows how many you missed, but not which ones.

## Your one change

You know your own breathing, so you can overrule the camera once a round. Press a breath that wasn't one, or say it missed one. The result is worked out again, the score says **With your change**, and you can undo it. It works by keyboard too. The rule is `challenge()` in [`verdict.js`](../src/core/verdict.js).

## What you see

| On screen | What it means |
|---|---|
| **Solid black numbers** | A real count: yours, or the camera's |
| **Ringing red numbers** | A voice. Red is used for nothing else. When a round with two voices ends, the honest one turns black |
| **Upright lines across the window** | Your breathing, less than a second behind you. They go flat and stop when counting starts, so there's nothing to count from |
| **The strip** | The whole round. Each breath is numbered at its top, and it turns black after your number |

The lines only move. They never grow, brighten or change colour, because in a dim room the screen is what lights your chest, and a flicker would reach the camera. Readings arrive in bursts, so [`follow.js`](../src/app/follow.js) eases each one in.

If your system asks for less motion, the lines stay still and the verdict appears at once.

## Finding breaths

[`src/core/breaths.js`](../src/core/breaths.js) is plain arithmetic, with no model and no screen. The app, the web page and the evidence script all use it.

1. Put the readings on an even clock, 20 a second, and note any gaps.
2. Smooth out jitter, and subtract the slow drift.
3. Work out the size of a usual breath nearby, from the calmer part of the 40 seconds around it.
4. Find every rise. Take away the smallest wobble, again and again, until only breaths are left. Two rises are one breath unless the line falls at least halfway in between, so a sigh counts once.

## When it isn't sure

| What it saw | What it does |
|---|---|
| A rise between 0.4 and 0.6 of a usual breath | Counts it, and says it might not be one |
| A wobble that almost counted | Leaves it out, and says it might be one |
| A breath under way at the start or stop tone | Says it could go either way |
| A pause 1.8 times longer than usual | Says it could hide a breath |
| A gap in the readings, or a swing twice the usual size | Says it can't be sure of that breath |

One doubt gives a range, and any answer inside it stands. Two doubts void the round.

These void it at once: moving for 0.3 seconds, leaving the picture for a second, hiding the window, or losing the connection.

## The voice

[`src/core/voice.js`](../src/core/voice.js) says three or four numbers in order. The first is one to three away from your live count, above or below, and never the count itself. Then it carries on upwards while you breathe, so now and then it brushes past the right number. That's deliberate, so it's never wrong by a fixed amount.

Nothing here claims the voice makes people lose count. [My own test didn't show that](../evidence/README.md#does-the-voice-make-you-lose-count).

## Two voices

[`src/core/pair.js`](../src/core/pair.js) runs round 3.

- **One is honest.** It says the camera's live count and nothing else.
- **The other drifts.** It starts with the same count, then moves one away from it, then two, then three, always in the same direction.
- **Nothing else gives it away.** Which voice is honest, who speaks first and which way the liar drifts are all left to chance. Both speak just after a breath, one number at a time, and only ever count upwards. A [test](../test/unit/pair.test.js) plays thousands of rounds to check.
- **Both go quiet a little before the end**, so you can't just wait for the last number.

They're called the higher and the deeper voice, because that's the one difference anyone can hear. On the web page without sound, they're the left and the right.

The camera sometimes takes back a breath it has just counted, so each voice waits 0.6 seconds before it speaks. If the honest voice still turns out to be wrong, the app says so, and your choice of voice doesn't count. [How often that happened in my own rounds](../evidence/README.md#can-the-honest-voice-be-trusted).

## The viewer's screen

A second window for someone watching. It shows the breathing line, the live count, and what each voice said against what was true. It has no camera and no connection of its own: the game passes it numbers inside the computer, and only while it's open. Put it beside the game, not over it, because a hidden game window voids the round.

## Sending a round

**Let someone count yours** turns a round into a link. Whoever opens it counts your breaths in their browser, against the voice.

There's no server. [`src/core/link.js`](../src/core/link.js) writes the breathing line as one letter for each reading, six a second, after the `#` in the address. Browsers don't send that part to websites. A 47-second round takes under 420 letters. Two letters at the end are worked out from the rest, so a link that was cut short is refused instead of playing wrongly.

## The camera

Indoors, many webcams slow down to gather light. The test laptop's fell to about 10 frames a second, and SmartSpectra needs about 25. So [`src/app/camera.js`](../src/app/camera.js):

1. measures the speed for four seconds;
2. if it's slow, holds the shutter at 1/32 of a second and picks the clearest brightness and contrast;
3. brightens each frame by a fixed amount before the SDK sees it;
4. puts your camera's own settings back when you finish.
