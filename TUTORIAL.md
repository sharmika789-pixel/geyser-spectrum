# Developing Geyser Spectrum

This tutorial walks through the structure and development workflow for the
Geyser Spectrum browser game. It uses plain HTML, CSS, JavaScript, and the
Canvas 2D API; there is no build step or third-party game framework.

## 1. Run the project

Open `index.html` in a modern browser. A local static web server is also useful
when testing browser features:

```powershell
python -m http.server 8000
```

Then visit `http://localhost:8000`. The application loads its scripts with
`defer`, in dependency order: element data and audio first, then the geothermal
world, spectroscope, game state, and finally the application controller.
Preserve that order if you add another script.

## 2. Understand the project layout

| File | Responsibility |
| --- | --- |
| `index.html` | Accessible page structure, canvases, game controls, menus, and result screens |
| `styles.css` | Visual system, responsive layouts, animation, and reduced-motion rules |
| `js/elements.js` | Element names, symbols, emission and absorption lines, and beam calibrations |
| `js/spectroscope.js` | Canvas spectrum drawing, instrument settings, and line-match analysis |
| `js/game.js` | Framework-independent round state, objectives, scoring, combos, and misses |
| `js/geothermal-world.js` | Canvas world, explorer movement, collision checks, hazards, and animation |
| `js/audio.js` | Synthesized music and sound effects using the Web Audio API |
| `js/main.js` | Level configuration, UI events, timers, menus, and connections between systems |
| `tests/game.test.js` | Automated tests for the game-state and scoring rules |

The scripts use small browser globals (for example, `window.SpectrumGame`)
rather than a module bundler. Keep game rules in `game.js` and rendering or DOM
behavior in their respective modules so they can be changed and tested
independently.

## 3. Add or adjust spectral data

Each entry in `js/elements.js` has this shape:

```js
{
  name: "Hydrogen",
  symbol: "H",
  incidentAngle: 34,
  absorption: [
    { wavelength: 410.2, intensity: 0.55 }
  ],
  lines: [
    { wavelength: 410.2, intensity: 0.52 }
  ]
}
```

Wavelengths are in nanometers and should fit the instrument's visible range
(380–700 nm). `lines` are the observed emission fingerprint; `absorption`
contains the target wavelengths the player must align. Intensities affect how
bright lines appear and which target is strongest in the beginner lock. The
incident angle is the calibration used by the advanced puzzle.

When adding an element, also add a corresponding radio option in
`index.html`. Keep each element's name and symbol consistent across its data
and option, then confirm it is included in the level's `elementNames` list in
`js/main.js`.

## 4. Render and analyze the spectrum

`js/spectroscope.js` owns the spectroscope Canvas. Its drawing routine scales to
the canvas size and device pixel ratio, draws the wavelength band and tick
marks, then overlays emission lines and any selected absorption targets.
`setLines`, `setSettings`, and `setTarget` update the instrument; the controls
in `index.html` call these methods through `main.js`.

The analyzer applies incident-angle and prism-dispersion offsets to observed
lines. Slit width determines whether nearby observations merge and sets the
matching tolerance. Matching assigns observed peaks to distinct target lines,
then combines precision, recall, and wavelength error into a confidence score.
A lock opens only when the expected lines are present, matched, and above that
level's confidence threshold. Split Lane passes each lane's targets through
the same analyzer and requires both lane results to resolve.

To debug a hard-to-match element, start with the calibration values and the
slit resolution (`0.22 nm` per pixel in the analyzer), then check closely
spaced lines. Do not lower a level's confidence threshold just to hide a
fingerprint or calibration problem.

## 5. Follow a round through the game

`js/game.js` is a small state machine. `start(rules)` resets the run and chooses
a sample; `submit` records a correct match, retry, misalignment, or miss;
`timeout` counts an unanswered sample as a miss; and `next` either advances or
evaluates the final objective. Its state includes the round, score, miss count,
current and best streaks, and the selected sample.

`js/main.js` translates player actions into those state transitions:

1. The player chooses an element from the radio group.
2. The selected target is sent to the spectroscope.
3. The game button requests analysis and submits the result to the state
   machine.
4. The HUD, feedback, score, progress, and timer are updated from the returned
   state.
5. The next-sample action advances the game or opens a win/loss result.

Beginner retries an incorrect element without spending a miss. A correct
element with a misaligned spectrum remains available to retune. Challenge
guesses and timeouts consume one of the run's allowed misses.

## 6. Configure a level or puzzle

The `LEVEL_CONFIGS` object near the top of `js/main.js` defines rounds,
required correct locks, miss limits, base points, streak requirements, pressure
cycles, element pools, confidence thresholds, and per-mode timers. Update the
level objective copy and result/unlock presentation when changing these rules.
The game engine validates its rule object when a run starts.

Levels 1 and 2 ask for a single element match in Beginner and a full spectrum
match in the timed modes. Levels 3 and 4 add three puzzle steps: identify the
fingerprint, set the element's incident angle, and align the full absorption
pattern. Level 4 forces Split Lane and requires both independently analyzed
patterns to resolve.

For a new level:

1. Add its validated rule values to `LEVEL_CONFIGS`.
2. Set the appropriate mode, controls, puzzle stages, and countdown in
   `updateGameModePresentation`.
3. Connect level selection and progression to the unlock state and result
   screen.
4. Check that the objective, score, timer, and miss counter describe the same
   rules.
5. Add an end-to-end playthrough and a failure-path check before tuning its
   pressure cycle or timer.

The campaign progress key is
`geyser-spectrum-highest-unlocked-level` in browser local storage. Use a fresh
browser profile or remove that key in the developer console to test a new
campaign.

## 7. Develop the geothermal world and controls

`js/geothermal-world.js` draws the basin and explorer on `#world-canvas`. The
world rebuilds its dimensions when the canvas resizes and scales its backing
store for high-density screens. The animation loop caps elapsed time per
frame, uses a lower frame rate while the explorer is idle, and stops when the
world is hidden or paused.

The explorer has position, velocity, facing, and jump state. Arrow keys or A/D
accelerate horizontally; Space, Up, or W queues a jump; pointer/touch presses
set a walking destination and focus the world for keyboard control. Movement
is constrained by terrain and active route blockages. Hazard collisions
recoil the explorer and notify `main.js`, which applies the gameplay penalty.

When adding a hazard, keep its collision check and drawing tied to the same
world coordinates and eruption cycle. Test its active and inactive states,
route reachability, keyboard movement, and pointer movement at both desktop
and mobile widths. Stop animation work when paused or offscreen rather than
adding timers that continue in the background.

## 8. Build the interface, audio, and result flow

Use semantic HTML controls for player choices and keep their state visible
through labels, status messages, and the HUD. The opening menu exposes the
mode selector before a run begins; it stays synchronized with the field-lab
selector and is disabled during an active run. `main.js` updates the score,
combo, sample progress, timer, and accessibility text from the game state.
Level outcomes are rendered by `showLevelResult`; keep win/loss requirements,
unlock notices, rewards, restart actions, and finale presentation consistent
with the configured rules.

The menu and settings controls are in `index.html`; their responsive styling
and transitions are in `styles.css`. Test the main menu, field guide, level
selection, sound settings, pause/resume, level restart, and both result paths.
Respect the reduced-motion media query when adding animations.

`js/audio.js` lazily creates an `AudioContext` after a user gesture and routes
music and effects through separate gain buses. Add a sound by defining it in
the audio module and calling it from the event that owns that feedback. Keep
the mute and master-volume controls functional, and report audio startup
errors in the sound-status element.

## 9. Verify changes

Run the focused automated game-state tests and JavaScript syntax checks from
the project root:

```powershell
node --test tests/game.test.js
node --check js/elements.js
node --check js/spectroscope.js
node --check js/game.js
node --check js/geothermal-world.js
node --check js/audio.js
node --check js/main.js
```

Then exercise the browser flow:

- Complete Levels 1–4 and verify each objective, score, reward, and next-level
  unlock. The current campaign has four levels, including the final
  Caldera Convergence.
- In each level, deliberately miss enough samples to reach the loss screen;
  verify restart starts a fresh run.
- Check a Beginner retry, a timed-out sample, a correct but misaligned lock,
  combo growth, bonus time, and the Level 3/4 multi-step requirements.
- Try arrows, A/D, Space, pointer walking, and touch input. Confirm that
  pausing freezes both the countdown and world, then verify resume and restart.
- Narrow the viewport and check that neither the lab controls nor the menu
  force horizontal page scrolling.
- Toggle audio, adjust volume, and check reduced-motion behavior.

The state-machine suite can run without a browser or additional dependencies.
Browser checks are still necessary for Canvas rendering, responsive layout,
input focus, audio gestures, and full menu-to-result integration.
