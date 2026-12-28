# SKYLINE CLUTCH

A walk-up esports arcade for the Cloud9 × JetBrains booth mini-game category. Choose a precision challenge or a timing challenge. Each run starts after a three-second countdown, lasts **45 seconds**, and ends with a local rank and a downloadable 1080 × 1350 PNG.

The arcade runs entirely in the client. The artwork, sound synthesis, QR encoder and game code ship with the project. There is no runtime package install, account, API key, database or CDN.

## Start locally

From the directory containing `index.html`, serve the files with any static HTTP server. For example, on a computer with Python 3, run this command on an available loopback port.

```sh
python -m http.server 8080 --bind 127.0.0.1
```

Open `http://127.0.0.1:8080/` in a modern desktop browser. For repeatable practice, use `http://127.0.0.1:8080/?seed=2027`. ES module loading needs HTTP or HTTPS. Stop the local server with Ctrl+C.

For a kiosk with no internet, keep the local server running on the kiosk. For phone play, open the deployed HTTPS page on the booth computer, or use a LAN address accessible to both devices on a venue-approved network. The phone must be able to load the page. There is no service worker or first-load offline cache.

## How to play

Choose a card, or press **1** for Spike Clutch or **2** for Baron Smite Race. Sound unlocks on a user gesture. The speaker toggles sound. The fullscreen control appears where the Fullscreen API is supported. Use the close button or Escape to abandon a run.

| Challenge | Desktop | Touch |
|---|---|---|
| VALORANT · Spike Clutch | Click the red visor once or the body twice. Press Space when the flash warning turns gold. | Tap a drone and use the shield button on gold. |
| Final defuse | Start a fresh Space hold during the last four seconds. Release inside green. | Hold the defuse button and lift your finger inside green. |
| League of Legends · Baron Smite Race | Press D or F when HP reaches the shown threshold. | Tap Smite once per round. |

### Spike Clutch

Ten 4.1-second waves put three moving targets into the arena at staggered times. Five waves include a flash. The ring warns for 1,240 ms. You get one turn attempt during that warning, with a 540 ms gold window before impact. Turning early or missing the flash costs the streak and 720 ms of vision.

- A first-shot headshot earns 240 points plus up to 90 for speed. Body hits earn 65 each. A headshot after a body hit earns 150. Taking an extra shot cannot raise the target's maximum score.
- The current multiplier applies to shot points. It starts at 1×, rises by 0.25× every three consecutive eliminations and caps at 3×. Missed shots, incomplete waves and missed flashes reset the streak.
- A wave clear adds 200 points, a successful dodge adds 160. At 41 seconds the arena becomes a one-attempt defuse. Hold for 1,700–2,300 ms and release before the final buzzer. A two-second hold is worth 1,500 points. Each millisecond away from ideal removes one point inside the band.
- Accuracy counts shots that connect. Average reaction measures time to the first hit on each target. The grade weights eliminations, headshots, accuracy, dodges and the defuse at 50%, 15%, 10%, 10% and 15%. S+ starts at 92%, S at 78% and A at 60%.

### Baron Smite Race

Five nine-second rounds simulate independent attacks by three allies and a rival. The abstract crystal represents the contested objective. Simulated HP is separate from any live game data.

The first two rounds use 900 HP. The last three use 1,200 HP. A cast succeeds while HP is positive and at or below that round's threshold. The rival secures the objective after 800, 645, 505, 395 and 310 ms respectively. A tie with the rival is late.

- Each round allows one cast. An early press consumes the attempt. Signed error measures the input against the first eligible damage tick. A negative number means early. A positive number can still win if it falls before the rival's secure.
- Each steal earns 1,000 plus up to 500 speed points, multiplied by the chain before the cast. Each steal adds 0.25× for the next round. A miss resets the chain. A perfect five-round run scores 11,250.
- A timeout counts as a failed round. It appears as a dash in the recap and contributes no invented reaction time. The HUD shows mean absolute error for actual presses and accuracy across resolved rounds. The result card reports steals out of five.
- Five steals averaging at most 180 ms earn S+. Four steals or five slower steals earn S, three earn A and the remainder earn B.

## Booth operation

1. Use a dedicated browser profile for the booth. Pick one mode for a timed challenge or let each visitor choose.
2. After the run, select the three-character tag or use the prefilled `C9A`. Save once. Only letters A–Z and digits 0–9 are accepted. Invite players to use anonymous tags.
3. The local leaderboard keeps ten entries per mode. Ties use higher accuracy, lower average reaction time and then earlier insertion order. Unranked runs show “Outside top 10”. A score card can be downloaded before saving. Its rank is a snapshot at that moment.
4. The results screen returns home after 60 seconds of inactivity. A modal closes after 45 idle seconds. The clock continues during frame stalls and backgrounding. A lost pointer capture or window blur cancels a held defuse.
5. Choose **Play on phone** to show a QR code for the current hosted page. The QR includes a valid numeric practice seed if present and strips other query data and fragments. At loopback addresses it shows setup instructions. URLs exceeding 134 UTF-8 bytes are displayed as text. The exported card uses an event pass badge if no usable QR is available.

Rankings live in that origin's localStorage. Each phone has its own board. If storage is unavailable or full, the arcade falls back to session memory. To start a new event, use a fresh dedicated profile. The board is for casual competition and is editable by anyone with access to browser storage.

## Reproducible practice

A decimal seed from 0 through 4294967295 fixes the wave schedule, movement and damage events. A missing or invalid seed starts a random run. Seeded leaderboards are isolated by seed and mode. Use the same viewport and input times for coordinate replays.

For seed 2027, threshold crossings occur at 6,944, 15,772, 24,717, 33,862 and 41,683 ms after GO. The first flash opens at 5,913 ms and lands at 6,453 ms. These are game-clock times, independent of the countdown.

## Architecture

| File | Responsibility |
|---|---|
| `index.html`, `styles.css` | Responsive kiosk, compact touch layout, controls, results and dialogs |
| `src/engine.js` | Seeded schedules, pose and hit tests, absolute-time state transitions, scores and grades |
| `src/renderer.js` | Canvas 2D arena, cached scenery, actors, damage effects, flash rings and defuse meter |
| `src/audio.js` | Gesture-activated Web Audio effects and short synthesized fanfare |
| `src/main.js` | Countdown, requestAnimationFrame loop, pointer and keyboard input, HUD and booth lifecycle |
| `src/board.js` | Validation, ranking, per-mode persistence and memory fallback |
| `src/card.js`, `src/qr.js` | PNG composition and local QR Model 2 byte-mode encoding |
| `src/*.svg` | Original vector crest, tactical drone and crystal illustrations |

The engine updates only its supplied state. It never reads the DOM, clock or ambient random source. The renderer scales by device pixel ratio up to 2×, with a four-million-pixel backing-store budget. Static scenery is cached until a resize. The target is 60 FPS on booth hardware. Real frame pacing depends on the device and display.

## Offline verification

Use Node.js 24 or a compatible version with the built-in test runner. No npm install is required.

```sh
node --test --test-concurrency=1 tests/engine.test.mjs tests/surface.test.mjs
python -B tests/check_markup.py
```

The tests cover deterministic runs, timing boundaries, HP transitions, score math, QR reference vectors, sorting, persistence failure, and simulated controller, canvas and audio calls. The Python standard-library check validates document nesting, local references, IDs and SVG XML. The surface tests use fakes. Browser rendering, audio playback, PNG download behavior, camera scanning and measured FPS require a real device.

## GitHub Pages handoff

1. Place this folder's contents at the repository root so that `index.html`, `.nojekyll`, `styles.css` and `src/` are siblings. Preserve case and relative paths.
2. Push to the intended branch and configure Pages to publish that branch's root directory. No build or environment variables are needed.
3. Open the published project URL with its trailing slash. Check the mobile QR with a second device. Try the seeded URL separately from the public leaderboard.
4. On a desktop and phone, complete both runs. Check the first sound gesture, mute, held release, resize, scores after reload, PNG dimensions and idle return. Measure frame pacing on the booth display before making a performance claim.
5. Record the two-minute walkthrough in `DEVPOST-SUBMISSION.md` and attach the deployed URL, repository URL and video in the entry form.

## Credits and license

Original code, illustrations and synthesized effects are provided under the MIT license in `LICENSE`. The team, competition and game names identify the event and skill references. Their names and marks remain with their respective owners. This independent entry uses no publisher assets, champion artwork, music files, game clients or game APIs.
