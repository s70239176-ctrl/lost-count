# How it works

```mermaid
flowchart TB
  cam[Webcam] -->|frames, 30 a second| page[Page in Edge or Chrome]
  page -->|each frame, on this computer| prog[Local program]
  prog -->|sendFrame| sdk[SmartSpectra SDK]
  sdk -->|chest trace, status| prog
  prog --> finder[Breath finder]
  finder -->|live count| voice[Wrong voice]
  finder -->|breathing out?| round[Start and stop]
  finder -->|real number| verdict[Verdict]
  answer[Your answer] --> verdict
```

SmartSpectra has no browser version, so the page opens the camera and a small Node program runs the SDK. The program answers only this computer.

## A round

1. **Settle.** At least 20 seconds, until the finder is sure of four breaths in a row. This is how it learns what a normal breath looks like for you.
2. **Start.** A tone plays as you breathe out, so there's no half breath to argue about.
3. **Count.** You count in your head. From round 2 the voice counts too.
4. **Stop.** After a number of breaths chosen in advance, and again as you breathe out. Round 1 is 8 to 11 breaths, round 2 is 13 to 17, round 3 is 20 to 25. You're never told.
5. **Answer.** The app waits two and a half more seconds of breathing before it settles the number.

| Your answer | Result |
|---|---|
| The same | You held it, and move on |
| One out | A draw. Same length again, because the camera can be one out too |
| Two or more out | You're told how many, and the strip marks every breath after your number |

It marks the breaths *after* your number because it knows how many you missed, but not which ones.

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
