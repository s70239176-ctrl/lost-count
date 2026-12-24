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
| **Your camera's settings** | The browser's storage on this computer | Until they've been put back |
| **Your Presage key** | The `.env` file on this computer, and Presage | Until you delete the file. Git ignores it |

The local program answers only this computer, and refuses requests from other websites.

## What goes to Presage

The SDK contacts Presage to check the key and count its use towards your plan. It needs the internet to keep going. Telemetry is off (`enableTelemetry: false`), and Presage's documentation says that then ["the SDK starts no telemetry session and transmits nothing"](https://presagetech.com/docs/smartspectra-sdk/telemetry-and-privacy) for telemetry. We don't ask for AI insights, and saw none in testing.

See Presage's [privacy policy](https://presagetech.com/legal/privacy-policy) for what it does with account data.

## Check runs

`node src/server.js --open --check` is for testing the camera's count. It saves numbers from each round in `logs/`: the breathing line, your clicks and your answer. It never saves pictures. Delete the folder whenever you like. Git ignores it.

## The recorded round

[`web/round.json`](../web/round.json) is 47 seconds of its maker's own breathing, published with their agreement. It's numbers only. The web page has no camera, stores nothing, and asks no other website for anything.

## What it never does

- Diagnose, treat, or give medical advice.
- Say what losing count means about you.
- Ask you to hold or change your breathing.
- Watch you before you agree, or after you finish.
