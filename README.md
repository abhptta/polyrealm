# PolyRealm 2.5D

A turn-based 2.5D isometric strategy game (ten realms, three generated worlds and four hand-made premium maps) that runs in any browser and as an app on your own iPhone and iPad. Personal project — see `docs/GAME_CONCEPT.md` for the design.

## Licence
Copyright (c) 2026 PolyRealm. All rights reserved. The code, art and text may not be copied, modified, redistributed, hosted or reused without prior written permission. Viewing this repository on GitHub does not grant a licence. See `LICENSE`.

## Play in a browser (quickest)
With Node installed: `npm install`, then `npm start` and open http://localhost:8080. Or, with nothing installed:

1. Open the `web` folder.
2. Double-click `index.html`. It opens in Safari/Chrome — that's it, no install needed.
3. Click **Open**, pick a realm and a map, then **Launch Campaign**.

Controls: tap/click a tile to select; tap a blue tile to move, a red tile to attack. Drag to move the map, pinch (or mouse wheel) to zoom. The game saves itself — reopen and press **Continue**.

Want a single file to keep or share? Run `node tools/build-single-file.js` → `dist/polyrealm.html`.

## Put it on your iPhone / iPad
You need a Mac with Xcode (free from the App Store). Full beginner steps: **`STEPS_TO_IPHONE.md`**.

Short version, in Terminal:
```bash
cd ~/Projects/PolyRealm
npm install
npx cap sync ios
npx cap open ios
```
Xcode opens → pick your Team under *Signing & Capabilities* → choose your iPhone → press ▶.

After you change the game (anything in `web/`), run `npx cap sync ios` again and press ▶ in Xcode.

## Project layout
```
web/                 the game (plain HTML/CSS/JS, no build step)
  index.html
  css/style.css
  sw.js              offline service worker (home-screen web app)
  js/config.js       error screen, factions, units, terrain, difficulty, APP_CONFIG (version, feedback link, DEV_MODE)
  js/prefs.js        settings saved on the device (tutorial done, colour-blind palette, text size, sound, volume)
  js/icons.js        custom SVG icon set, shared by the HTML and the canvas
  js/maps.js         premium premade worlds (fixed hand-made boards) and their setup cards
  js/state.js        game state + setup screen cards
  js/map.js          map generation and spawns
  js/game.js         units, cities, combat, harvesting
  js/panel.js        selection panel: unit, city and tile actions
  js/tech.js         tech tree, research screen
  js/rewards.js      city level-up rewards, Chronicle score, veterans, ancient ruins
  js/ai.js           turn order, AI opponents (Easy/Normal/Hard tactics), victory/defeat, turn summary
  js/render.js       2.5D isometric renderer
  js/soldiers.js     sprites for the foot soldiers (Spearman, Swordsman, Axeman, Berserker)
  js/anim.js         move/attack/siege/level-up/turn animations (off with reduced motion)
  js/sound.js        synthesised sound effects (WebAudio, starts on the first tap)
  js/input.js        tap / drag / pinch / wheel
  js/save.js         auto-save + continue (localStorage), save versions + migration, damaged-save recovery
  js/hotseat.js      pass-and-play: handoff screen, per-player fog and turn events
  js/vision.js       live fog of war: sight, AI map memory
  js/naval.js        harbours, boats, warships, landmasses, naval AI
  js/tutorial.js     first-game interactive tutorial
  js/tips.js         one-time contextual tips
  js/codex.js        how-to-play codex and the Settings sheet
  js/realmlist.js    units and cities list (VoiceOver-friendly play)
  js/main.js         screens and app start
ios/                 Xcode project made by Capacitor (don't edit ios/App/App/public — it's copied from web/)
tests/unit.test.js   rule tests (balance, saves, tech, elite units, ruins, veterans, realms, new units, premade maps)
tests/smoke.js       headless test on iPhone + iPad screen sizes
tests/hotseat.js     setup options + pass-and-play e2e
tests/features.js    catapult, level-up, sound settings and units list e2e
tests/seas.js        harbour, warship, boats, sea battle, fog and tips e2e
tests/offline.js     offline (service worker) + CSP test
tests/shots.js       where e2e screenshots go (gitignored test-output/; npm run shots refreshes tests/screenshots/features/)
tests/feature-shots.js  screenshots of features -> tests/screenshots/features/
tests/design-shots.js  before/after design screenshots -> tests/screenshots/design/
design/icon.svg      app icon artwork (tools/make-icons.js renders all icon + splash sizes)
tools/               single-file build, icon generator, quality audit, AI-vs-AI simulator + report, local server
docs/GAME_CONCEPT.md design source of truth
reference/           the original single-file game and review screenshots
docs/                quality review, feature parity, release checklist, privacy, Herdr setup, progress
REVIEW.md  PLAN.md  AGENTS.md  CLAUDE.md  STEPS_TO_IPHONE.md  CHANGELOG.md
```

## Test
```bash
npm install
npm test          # lint + unit tests + e2e; needs Google Chrome installed (set CHROME_PATH if it's somewhere unusual)
npm run audit:quality   # quality probes: performance, accessibility, security, release
```
It plays both maps on an iPhone (390×844) and iPad landscape (1366×1024) screen with real touch input, checks saving, winning and losing, and fails on any console error. Screenshots land in the gitignored `test-output/screenshots/`; `npm run shots` refreshes the committed ones in `tests/screenshots/features/`.

## Settings
`web/js/config.js` → `APP_CONFIG`:
- `FEEDBACK_URL` — where the **Feedback** button goes. Put your email in: `mailto:you@example.com?subject=PolyRealm%20feedback`.
- `DEV_MODE` — developer tools (reveal map, +gold). Keep `false` for anything friends play.
