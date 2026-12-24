# SmartSpectra notes

`@smartspectra/node-sdk` 3.5.0, on a Windows 11 laptop (Intel i5-4200U, 8 GB of memory, built-in webcam), 22 to 24 December 2026. These are things I saw on one machine, not statements about the SDK in general.

## How it's called

Everything is in [`src/presage/session.js`](../src/presage/session.js).

```js
new SmartSpectraSDK({ apiKey, requestedMetrics: [MetricType.CHEST_BREATHING], enableTelemetry: false })
```

| Call or event | What the app does with it |
|---|---|
| `useCustomInput()`, `sendFrame(...)` | Hand over each webcam frame, with the camera's own time |
| `metrics`, `decodeMetrics` | Take the chest trace (`breathing.upperTrace`) |
| `validationStatus` | Turn into directions, or void the round |
| `processingStatus` | Wait for `kRunning` |
| `error` | Reconnect, or explain in one sentence |
| `insight` | Counts them. It never asks for any, and has seen none |

## What I saw

| | What happened | What the app does |
|---|---|---|
| **Speed** | The longest live session ran 340 seconds at 29.2 frames a second. Readings usually arrived 0.03 seconds after the frame | Reads the count live |
| **Start-up** | 4 to 20 seconds before readings came | One connection lasts the whole game |
| **Slow camera** | Below about 25 frames a second it stops with `kSustainedLowFrameRate` | Holds the camera's shutter. See [the camera](how-it-works.md#the-camera) |
| **Two requests at once** | Asking for the chest trace and face landmarks together stopped it with `kProcessingFailed`, usually within a few frames | Asks for the chest trace only |
| **Framing** | No readings until the picture reached the lower ribs | "Show more of your chest" |
| **Dropped internet** | `kNetworkError` ends the session. It happened in 5 of 8 full sessions one evening, on a poor connection | Voids that round, reconnects up to four times, and keeps the rounds you held |
| **Silent stall** | Once, `sendFrame` refused every frame for about 20 seconds with no error event | Treats two seconds of refusals as a dropped connection |
| **Run to run** | The same film gave a slightly different line each time. One small breath was counted in one run and not in another | Reports near misses as doubts |
| **Recorded film** | On Windows it couldn't open my MP4 files | Films were decoded separately and passed in frame by frame |

## Signals it doesn't use

Pulse, blinking, talking and breathing rate. The game needs the moment of each breath, and the rate is an average.
