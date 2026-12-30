# Throttle to Product

A playable side-scroller of my career so far: a biker who pretended to be a developer, then pretended really hard to be a product manager.

**Play:** https://vrishank-gupta.github.io/throttle-to-product/
Add your name to the link to get greeted: `…/throttle-to-product/#YourName`

## How it's made

No game engine and no libraries. It's plain HTML, a `<canvas>` and about 2,500 lines of JavaScript.

- **Physics:** gravity, variable-height jumps, coyote time, jump buffering, double jump, one-way and moving platforms, and terrain built from math functions (sine hills, quadratic ramps, pits).
- **Rendering:** layered parallax backgrounds, a sprite drawn once per frame to an offscreen canvas and stamped with an ink outline, particles, and a colour grade.
- **Quality tiers:** the game measures its own frame rate on the title screen and picks how many effects your machine can handle. It never drops below full resolution, so text stays sharp.
- **Sound:** every sound effect and the engine note are synthesised live with the Web Audio API. No audio files.
- **Ghost racing:** your best run is recorded at 20 frames a second and replayed as a ghost next time.
- **Characters** comment on how you're actually playing (coffees drunk, meetings declined, flips landed).
- **Controllers and phones:** the Gamepad API for controllers, touch buttons on phones.

Press the backtick key (`` ` ``) in game to see the debug view: hitboxes, velocity vectors, the terrain curve and frame timing.

## Files

| File | What's in it |
|---|---|
| `index.html` | Title, pause, quest log and end screens |
| `js/data.js` | All the content: levels, signs, characters, jokes |
| `js/game.js` | Engine, physics, rendering, audio |
| `js/touch.js` | On-screen controls for phones |
| `js/office.js` | Leaderboard used only when hosted on claude.ai; does nothing elsewhere |

To run it locally, open `index.html` in a browser.
