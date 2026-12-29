# Geyser Spectrum

A responsive, dependency-free geothermal world and spectroscope lab built with HTML, CSS, JavaScript, and the Canvas 2D API.

## Run locally

Open `index.html` in a modern browser, or serve the project directory with any static web server.

For a guided walkthrough of the architecture, spectral matching, level
configuration, controls, and development workflow, see [TUTORIAL.md](./TUTORIAL.md).

## Project structure

- `index.html` — semantic page structure and accessible controls
- `styles.css` — responsive layout, components, and visual system
- `js/audio.js` — generated ambient music and synthesized interface, match, and eruption effects
- `js/geothermal-world.js` — animated volcanic landscape with light shafts, ember and vapor particles, glowing magma, steam, and branching lightning
- `js/elements.js` — six elemental emission/absorption fingerprints and advanced beam-angle calibrations
- `js/spectroscope.js` — responsive Canvas 2D spectrum renderer with adjustable incident angle, prism dispersion, and slit width
- `js/game.js` — standalone game state and scoring
- `js/main.js` — connects game state, interface, and instrument

## Game

Explore the animated geothermal basin, then choose a mode and identify the unknown Hydrogen, Helium, or Neon samples in the selected level from their emission lines. Guided Beginner gives 90 seconds per sample, highlights only the strongest absorption target, provides step-by-step hints, and lets you retry guesses without losing time or combo. Field Challenge keeps the full absorption lock and 30-second countdown; wrong guesses end the sample, while timeouts advance automatically. Misses reset the combo. In either mode, consecutive accurate matches build a score multiplier (up to 5×) and award up to 8 bonus seconds for the next sample.

Level 1 is complete after five samples with at least three locks opened; three missed samples end the run. Correct locks start at 100 points, with combos multiplying awards. Wins earn a Bronze Field Observer badge, Silver Spectrum Scout at 500 points, or Gold Prism Master at 800 points.

Winning Level 1 unlocks Level 2. It has six samples, requires four locks opened, allows two missed samples, awards 150 base points per lock, and increases geyser pressure cycles to 12 seconds.

Level 2 unlocks Level 3: an eight-sample advanced run requiring five locks and a three-lock combo, with six possible elements, 200 base points per lock, and nine-second geyser cycles. Its per-sample timer is 45 seconds in Beginner, 24 seconds in Field Challenge, and 35 seconds in Split Lane. Each lock is a three-step puzzle: identify the full emission fingerprint, calibrate the incident beam angle, then align every absorption line at 90%+ wavelength confidence. Split Lane synchronizes both patterns, and the HUD tracks the best streak toward the combo requirement.

Winning Level 3 unlocks the final Caldera Convergence: ten samples, seven synchronized locks, a four-lock streak, 95%+ wavelength confidence, and only two misses allowed. Rapid 4.2-second geyser cycles and a 24-second split-lane countdown keep pressure high. The final victory triggers a staged twin-spectrum finale and a unique Caldera Keeper reward. Level unlocks are saved in browser local storage; all levels include a restart option.

Split Lane mode layers two parallel geothermal routes and drifting steam into the field scene. It gives 60 seconds per sample and splits each element’s full absorption pattern between two independently evaluated lanes. Both lane patterns must be aligned together to synchronize the lock. Consecutive synchronized locks use the existing combo score multiplier and award bonus time; its countdown warnings are gentler than Field Challenge.

The opening expedition menu includes campaign level and mode selection, a field guide, and sound settings. During a run, use Pause or the MENU button to suspend the countdown and geothermal animation; resume, restart the level, switch levels, and adjust audio from the pause menu. Menu screens and game results transition with reduced-motion support.

The session HUD tracks the countdown, score, correct-answer combo, misses, current level, and sample progress.

Original Web Audio ambience and synthesized effects play after the first user interaction. Open Sound Settings from the menu or header to toggle all audio or adjust the master volume; spectral locks, misses, buttons, geyser eruptions, and the final sequence each have distinct cues.

Focus the geothermal scene, then use the left/right arrow keys or A/D to walk the field explorer and Space to jump. Rotating vent rings telegraph staggered eruptions that temporarily block the ground route; jump over an active plume or wait for it to cool. Moving, spinning slag rocks cross the jump path. Collisions knock the explorer back and, during an active sample, cost five seconds. Click or tap the landscape to walk toward a location; the headlamp follows the pointer.

Use the spectroscope controls to switch between emission lines and a full rainbow band, then adjust incident light angle, prism angle, and slit width to reshape the spectrum. Guided Beginner in Levels 1–2 asks you to align the strongest line; Field Challenge and Split Lane use the full pattern at 80%+ wavelength confidence. Levels 3 and 4 require their multi-step full-pattern locks at 90% and 95% confidence. A wide slit can merge nearby lines, while angle and prism misalignment shift the measured wavelengths.

## Test

Run the game-state unit tests and JavaScript syntax checks with Node.js:

```powershell
node --test tests/game.test.js
node --check js/game.js
```

The detailed [development tutorial](./TUTORIAL.md) includes the full syntax
check list and a browser regression checklist for the campaign, controls,
responsive layout, audio, and result screens.
