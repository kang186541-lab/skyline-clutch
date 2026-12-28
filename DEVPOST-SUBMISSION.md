# SKYLINE CLUTCH

**Cloud9 × JetBrains · Sky’s The Limit Hackathon 2026**  
**Category 3 · Event Booth Mini-Game**  
[Live playable demo](https://kang186541-lab.github.io/skyline-clutch/) · [Seeded practice mode (`?seed=2027`)](https://kang186541-lab.github.io/skyline-clutch/?seed=2027) · [MIT source repository](https://github.com/kang186541-lab/skyline-clutch)

## Elevator pitch

Thirty targets or five objective steals. Play a 45-second esports challenge, claim a spot on the booth leaderboard and take home a score card with a playable QR code.

## Inspiration

A booth visitor can spot a great play from across the room. The harder part is giving them a turn before the line moves on. We chose two moments a crowd can read immediately. A drone exposes its bright visor. A health bar drops toward a marked threshold. In either case the audience can see the opportunity before the player acts.

## What it does

**Spike Clutch** puts the player in ten short 1v3 encounters. A precise shot takes out a target immediately. A body hit leaves a second shot to make. The player has to look away at the right instant during five incoming flashes. The final four seconds turn a quick tap into a steady hold and release.

**Baron Smite Race** puts the player in charge of one decisive input. Simulated attackers chip away at an original crystal objective. A rival adds surprise damage and a finishing hit. The player gets one cast per round. The five-round recap shows exactly how early or late each input landed, alongside the steal rate.

Both modes offer a three-second introduction, live statistics, a clutch grade and a separate local top ten. Visitors can use an anonymous arcade tag. A 1080 × 1350 PNG records their run. A phone can scan the hosted kiosk URL and play its own game. Scores stay on the device that earned them.

## How we built it

We separated the simulation clock from the drawing loop. A seed creates the complete set of enemy spawns and damage events. A timestamp advances the rules through every crossed deadline. A late frame can skip a visual effect without losing a flash, changing a damage total or awarding a second cast.

The engine and renderer share a target pose in CSS pixels. The arena draws its own scenery, drones, crystal, damage trails and timing rings on a high-DPI canvas. Static scenery is cached. Small original SVG illustrations give the two challenges different silhouettes on the selection screen.

Web Audio oscillators and filtered noise produce the headshot ping, warning sweep, thunder, countdown and closing fanfare. The QR encoder and PNG compositor also run locally. The project has no runtime dependencies beyond modern browser APIs and the files in the repository.

## Challenges and fixes

- **Fairness across frame rates.** We replayed the same successful Spike run at 30 Hz, 60 Hz and only at the input timestamps. The final engine states match. A skipped-frame test also covers a full missed Smite round.
- **The wrong incentive.** A body hit followed by a headshot could earn more than a single precise hit. We lowered the follow-up award and added a regression test. A body hit and finisher now earn 215 base points together, below the 240-point minimum for a clean headshot.
- **Portable booths.** Browser storage can be blocked. The scoreboard keeps working in memory and labels that limitation. The QR panel also avoids sending visitors to the kiosk’s loopback address.

## Best AI-Powered Workflow Story

We used OpenAI Codex to draft the simulation, connect the controls and build an offline test harness. The most useful output was a failed test.

The simulated perfect player dodged only two of five flashes. At first glance, the 540 ms dodge window looked suspect. We inspected the recorded seed instead. The replay helper always fired the third shot before processing the dodge, even when the dodge timestamp came first. The engine correctly ignored the stale command. We sorted the scripted actions by timestamp and kept the original timing rule. The exact same run then cleared all 30 targets and all five flashes under three update schedules.

We also checked the locally generated QR matrices against an independent offline encoder. Four reference cases cover both sides of the 106-to-107-byte version boundary and the 134-byte upper limit. The test suite stores the resulting checksums, so a contributor can repeat the checks with Node alone.

AI helped us produce code, adversarial cases and the explanation of each failure. We kept the proof boundaries explicit. A mocked audio node can prove a stop time was scheduled. Only listening to the booth speakers can establish how the sound comes across. That distinction shaped the handoff to the browser QA operator.

## What we learned

A single input can be a complete game when the player can see why it succeeded or failed. The signed reaction error makes the next attempt specific. Someone who pressed 40 ms early has a better reason to retry than someone who saw only a loss screen.

## What we are proud of

- A full round fits in 48 seconds including the opening countdown.
- Both modes share the same clock, input conventions and result flow.
- Players can take a score card away without giving us a name or an email address.
- The deterministic test suite exercises 500 simulated objective races and checks all four grade bands.

## What is next

Test with a real queue and measure frame times on the kiosk and lower-end phones. Watch whether first-time players understand the gold flash ring and green defuse band without coaching. Use that observation to refine the cues. A future optional event server could support a shared tournament bracket if an organizer needs verified cross-device rankings.

## Built with

JavaScript ES modules, Canvas 2D, SVG, HTML, CSS, Web Audio, localStorage, Node.js test runner, Python for offline validation, OpenAI Codex.

## Two-minute demo script

Use the hosted page with `?seed=2027` and show the practice indicator. This is a recording plan. Use the actual results and device captures in the submitted video.

| Video time | On screen | Voiceover |
|---|---|---|
| 0:00–0:06 | Show both illustrated mode cards and the phone QR control. | “This is Skyline Clutch. Pick the aim challenge or the timing challenge. You get 45 seconds.” |
| 0:06–0:09 | Press 1. Show the live three-count. | “One visor hit, or two body hits.” |
| 0:09–0:26 | Play the first waves. Use Space when the warning turns gold. | “The targets move. The gold ring gives me a brief chance to dodge the flash while keeping my streak.” |
| 0:26–0:50 | Keep playing. Focus the capture on one clear, the multiplier and reaction time. | “The crowd can follow the score, accuracy and grade. The final wave changes the kind of input I need.” |
| 0:50–0:54 | As the defuse begins, hold Space for two seconds and release inside green. | “Hold. Wait for green. Release.” |
| 0:54–1:00 | Save C9A, briefly show the leaderboard and return to the mode screen. | “Scores stay on this booth. There’s no account setup.” |
| 1:00–1:03 | Press 2. Show the second countdown. | “Now I get one cast per objective.” |
| 1:03–1:48 | Play five rounds. Cast deliberately early once, then aim for the thresholds. | “Three attackers and a rival change the damage rhythm. Watch 900 become 1,200. The negative split shows my early cast. By the last round, the rival leaves only 310 milliseconds.” |
| 1:48–1:55 | Show the signed split recap and download the PNG. Cut to the opened card. | “Here’s the result I can take home, with the grade, local rank and a QR code to play again.” |
| 1:55–2:00 | Show the seeded test output and return to the title screen. | “One seed lets us replay the exact encounter, catch scoring mistakes and reset for the next player.” |

### Submission handoff

Attach the actual public project page, MIT repository and recorded walkthrough after deployment and device QA. The original art and effects were made for this entry. References to esports titles and the event do not imply official endorsement. No third-party game assets or music recordings are included.
