# Family Robot

A micro:bit buggy with a Pixel phone for a face, and Claude for a brain.
Live at https://robot-tau-cyan.vercel.app — every push to `main` deploys.

## What's where

| File | What it does |
| --- | --- |
| `index.html` | The phone: face, ears, voice, camera, Bluetooth, games, homework, Setup |
| `api/chat.js` | Calls Claude with the key kept server-side; web search on; falls back to an older model if a newer one is refused |
| `api/spotify.js` | Plays music by driving the Spotify app over Spotify Connect |
| `microbit/family-robot-body.js` | The buggy's program: smooth motors, curves, speeds, lights, wall stop |

## Vercel environment variables

- `ANTHROPIC_API_KEY` — the Robot workspace key (set a monthly spend limit on that workspace)
- `ALLOWED_ORIGIN` — `https://robot-tau-cyan.vercel.app`
- `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `SPOTIFY_REFRESH_TOKEN` — see the top of `api/spotify.js`

## Flashing the buggy

1. makecode.microbit.org → New Project → JavaScript view
2. Extensions: add `robobit` and `bluetooth` (accept removing radio)
3. Project Settings: turn on **No Pairing Required**
4. Paste `microbit/family-robot-body.js`, Download, drag the `.hex` onto the MICROBIT drive
5. Sleepy face on the micro:bit = waiting for the phone

## Commands the phone sends the buggy

One line each: `F` `B` forward/back · `L` `R` spin · `P` party spin · `Q` `E` curve left/right ·
`S` stop · `V<n>` cruising speed · `T<n>` turning speed · `0`–`7` lights (off red green blue yellow purple white rainbow).
The buggy stops by itself if it hears nothing for 1.5 seconds.

## Speeds and calibrating

Setup → Driving has sliders for slow, normal, fast and turning speed; they're sent to the buggy as soon as they change. Then Tap **Drive 50 cm**, measure, adjust centimetres per second; tap **Turn 90°**
and adjust seconds per quarter turn until it's a clean right angle. Distances, angles and the
pen drawings all use these two numbers.
