# Consent and data

## Before the camera opens

The first screen says what is read, what stays on the computer and what goes out. Nothing opens until you press **Agree and open the camera**. The browser asks as well.

## What happens to your data

| | Where it goes | How long it's kept |
|---|---|---|
| **The picture** | From the page to a program on the same computer, which hands each frame to the SmartSpectra SDK running there | One frame at a time. Never saved |
| **Your breathing line** | This computer's memory | Until you finish, close the app or reconnect |
| **Your answers** | The page's memory | Until you close the window |
| **The strip, if you press Save as a picture** | Your downloads folder. It has the breathing line and the counts, and no camera picture | Until you delete it |
| **A link, if you make one** | Wherever you send it. It holds that round's breathing line, the breaths counted and your answer. No picture, name or date | You can't take back a link you've sent |
| **The viewer's screen, if you open it** | Another window on this computer. It's passed the same numbers, and no picture | Until you close it |
| **Your camera's settings** | The browser's storage on this computer | Until they've been put back |
| **Your Presage key** | The `.env` file on this computer, and Presage | Until you delete the file. Git ignores it |

The local program answers only this computer, and refuses requests from other websites.

## What goes to Presage

The SDK contacts Presage to check the key and count its use towards your plan. It needs the internet to keep going. Telemetry is off (`enableTelemetry: false`), and Presage's documentation says that then ["the SDK starts no telemetry session and transmits nothing"](https://presagetech.com/docs/smartspectra-sdk/telemetry-and-privacy) for telemetry. The app doesn't ask for AI insights, and saw none in testing.

### What was measured

On 24 December 2026, 40 seconds of film went through the SDK twice, while I measured everything the whole computer sent.

| | First run | Second run |
|---|---|---|
| Frames read | 1,186 | 1,186 |
| Sent by the whole computer | 468 KB in 71 seconds | 485 KB in 77 seconds |
| That is, each second | 6.6 KB | 6.3 KB |
| The same computer just before, doing nothing | 6.4 KB a second | 9.2 KB a second |

That's less than half a kilobyte for each frame, with everything else on the computer included. It's far too little to be the pictures. The SDK's program was connected to one address each time.

This is one laptop, and I can't see inside what was sent. In the second run the connection to Presage kept failing, and the SDK reported some usage it couldn't deliver.

See Presage's [privacy policy](https://presagetech.com/legal/privacy-policy) for what it does with account data.

## Links

A link is only made when you press the button, after a box says what's in it. The app doesn't send it anywhere: it puts it on your clipboard. The round sits after the `#` in the address, which browsers don't send to the website. But anywhere you paste it, such as a chat or a public post, will have it.

## The fair test

`npm run fair` keeps each round's totals in `logs/fair-test.json`: how long it was, whether there was a voice, your answer and the camera's count. No pictures and no breathing line. Git ignores the folder.

## Check runs

`node src/server.js --open --check` is for testing the camera's count. It saves numbers from each round in `logs/`: the breathing line, your clicks and your answer. It never saves pictures. Delete the folder whenever you like. Git ignores it.

## The recorded round

[`web/round.json`](../web/round.json) is 47 seconds of its maker's own breathing, published with their agreement. It's numbers only. The web page has no camera, stores nothing, and asks no other website for anything. If you open a link to someone's round, it's read by the page in your browser, and goes no further.

## What it never does

- Diagnose, treat, or give medical advice.
- Say what losing count means about you.
- Ask you to hold or change your breathing.
- Watch you before you agree, or after you finish.
