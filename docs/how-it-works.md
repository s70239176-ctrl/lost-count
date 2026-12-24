# How it works

![Webcam frames go through the page and a local program to the SmartSpectra SDK, which returns the chest trace. The breath finder uses it to aim the voice, start and stop the round, and settle the verdict against your answer.](images/flow.svg)

SmartSpectra has no browser version, so the page opens the camera and a small Node program runs the SDK. The program answers only this computer.

## A round

1. **Settle.** At least 20 seconds, until the finder is sure of four breaths in a row. This is how it learns what a normal breath looks like for you.
2. **Start.** A tone plays as you breathe out, so there's no half breath to argue about.
3. **Count.** You count in your head. From round 2 the voice counts too.
4. **Stop.** After a number of breaths chosen in advance, and again as you breathe out. Round 1 is 8 to 11 breaths, round 2 is 13 to 17, round 3 is 20 to 25. You're never told.
5. **Answer.** The app waits two and a half more seconds of breathing before it settles the number.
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
| **Ringing red numbers** | The voice. Red is used for nothing else |
| **Upright lines across the window** | Your breathing, a fraction of a second behind you. They go flat and stop when counting starts, so there's nothing to count from |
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

We don't claim the voice makes people lose count. [Our own test didn't show that](../evidence/README.md#does-the-voice-make-you-lose-count).

## The camera

Indoors, many webcams slow down to gather light. The test laptop's fell to about 10 frames a second, and SmartSpectra needs about 25. So [`src/app/camera.js`](../src/app/camera.js):

1. measures the speed for four seconds;
2. if it's slow, holds the shutter at 1/32 of a second and picks the clearest brightness and contrast;
3. brightens each frame by a fixed amount before the SDK sees it;
4. puts your camera's own settings back when you finish.
