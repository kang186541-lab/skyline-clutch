# Skyline Clutch · Offline verification

## Results

Windows, Node.js 24.14.0. Runs used a single test worker. No browser, game client, site deployment, external service, package install or paid action was used.

| Check | Outcome | Evidence |
|---|---|---|
| Engine, scoring, rankings and QR | 32 / 32 passed | `tests/engine.test.mjs` |
| Static page and simulated platform calls | 5 / 5 passed | `tests/surface.test.mjs` |
| JavaScript syntax | 9 / 9 passed | `node --check` on seven application modules and two test modules |
| HTML structure | Passed | 212 elements, 74 distinct IDs, local references and balanced nesting |
| SVG | Passed | XML parse of all inline SVG fragments and three standalone files |
| QR encoding | 4 / 4 identical matrices | Independently compared with Python qrcode at 28, 106, 107 and 134 bytes, byte mode, mask 0, level L |

The local HTML check uses Python's standard HTML parser and explicit checks for this document's HTML5 elements. A separate legacy HTML4 parser did not recognize modern elements such as canvas, section and svg. The structural checks do not constitute full HTML5 conformance certification.

## Reproduce from the source folder

```sh
node --test --test-concurrency=1 tests/engine.test.mjs tests/surface.test.mjs
python -B tests/check_markup.py
```

The final Node run reported 37 passes, 0 failures, 0 skipped and 0 cancelled. No uncaught errors or console errors appeared during that run. The engine replay agrees across 30 Hz, 60 Hz and sparse input-only updates. A timestamp-order mistake in the first replay fixture and an incomplete URL mock were corrected before the final run. A regression test covers the body-then-head points exploit.

## Browser QA handoff

Use the production page and a second mobile device. Begin with a fresh browser profile. Compare the normal board and `?seed=2027`.

- Check the home cards, icon buttons and focus at 1366 × 768, 390 × 844 portrait and phone landscape. Check for obscured enemies and clipped instructions after rotation.
- Complete Spike with both body and head hits. Try an early turn, a turn on gold and a fresh two-second defuse hold. Cancel one hold by moving focus away. Verify the correct outcome.
- Complete Smite using D, F and touch. Confirm 900/1,200 thresholds, no double casts, early and late feedback, five results and the measured error display.
- Test first-gesture sound, muted play, a complete finish fanfare and a quiet return to the menu. Try the fullscreen control if supported.
- Save a three-character score and reload. Confirm local persistence and mode separation. Verify that a second device has a separate board.
- Download and open a 1080 × 1350 PNG. Check the player tag, local rank, stats, QR quiet zone and correct linked page. Scan the phone panel and exported card with a camera.
- Measure real frame pacing on the kiosk, including damage bursts. Confirm a 45-second run after the three-count, a modal timeout at 45 idle seconds and home reset at 60 idle seconds on results.

The above browser and hardware checks are pending. No contest submission or publication is claimed.
