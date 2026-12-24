# Setup and problems

## What you need

- A computer with a webcam. It has only been tested on Windows 11.
- [Node](https://nodejs.org) 22 or newer.
- Edge or Chrome. Other browsers can't hand over camera frames fast enough.
- Internet, for as long as you play.
- A SmartSpectra key from [physiology.presagetech.com](https://physiology.presagetech.com).

## Install

```
git clone https://github.com/s70239176-ctrl/lost-count.git
cd lost-count
npm install
```

Copy `.env.example` to `.env`, and put your key after the equals sign. Then run `npm start`. A window opens. Leave the terminal running, and close it when you're done.

## Where to sit

- The laptop on a table, not your lap.
- The picture from the top of your head to your lower ribs.
- A lamp or window in front of you, not behind.
- Nobody else in view, and no posters or photos of faces.
- The charger plugged in.

## If something goes wrong

| What you see | What to do |
|---|---|
| "There's no Presage key yet" | Check that the file is called `.env`, not `.env.txt`, and start the app again |
| "Show more of your chest" | Tilt the screen down, or sit further back |
| "It's too dark" | Put a lamp in front of you |
| "The camera is too slow" | Add light, close other programs, and plug in the charger |
| The picture flickers, then goes darker | Normal. The app is holding the camera's shutter to keep it fast. It puts it back when you finish |
| The camera stays dark afterwards | Open the app again, let the camera start, and press **Finish and close the camera** |
| "It can't reach Presage" | Check the internet, then try again |
| "The camera didn't open" | Close anything else that's using it |
| "Lost count is already running" | Use the window that's open, or close the other terminal |
| No voice | Your computer has no English voice installed. The voice's numbers show on screen instead |
| The two voices sound alike | Your computer has only one English voice, so the app plays it at two pitches. Tick **Show the voices' numbers as well**: the higher one is on the left |
| "This window was hidden" with the viewer's screen open | Put the two windows side by side, so neither covers the other |
