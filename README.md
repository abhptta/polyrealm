# PolyRealm 2.5D

A turn-based 2.5D isometric strategy game (six fantasy realms, two maps) that runs in any browser and as an app on your own iPhone and iPad. Personal project — see `docs/GAME_CONCEPT.md` for the design.

## Play in a browser (quickest)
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
  js/config.js       factions (realm colours), units, terrain, APP_CONFIG (feedback link, DEV_MODE)
  js/icons.js        custom SVG icon set, shared by the HTML and the canvas
  js/state.js        game state + setup screen cards
  js/map.js          map generation and spawns
  js/game.js         units, cities, combat, harvesting, selection panel
  js/ai.js           end turn, AI opponents, victory/defeat
  js/render.js       2.5D isometric renderer
  js/anim.js         move/attack/capture/turn animations (off with reduced motion)
  js/input.js        tap / drag / pinch / wheel
  js/save.js         auto-save + continue (localStorage)
  js/main.js         screens and app start
ios/                 Xcode project made by Capacitor (don't edit ios/App/App/public — it's copied from web/)
tests/smoke.js       headless test on iPhone + iPad screen sizes
tests/design-shots.js  before/after design screenshots -> tests/screenshots/design/
design/icon.svg      app icon artwork (tools/make-icons.js renders all icon + splash sizes)
tools/               single-file build, icon generator
docs/GAME_CONCEPT.md design source of truth
reference/           the original single-file game and review screenshots
REVIEW.md  PLAN.md  AGENTS.md  CLAUDE.md  STEPS_TO_IPHONE.md
```

## Test
```bash
npm install
npm test          # needs Google Chrome installed; set CHROME_PATH if it's somewhere unusual
```
It plays both maps on an iPhone (390×844) and iPad landscape (1366×1024) screen with real touch input, checks saving, winning and losing, and fails on any console error. Screenshots land in `tests/screenshots/`.

## Settings
`web/js/config.js` → `APP_CONFIG`:
- `FEEDBACK_URL` — where the **Feedback** button goes. Put your email in: `mailto:you@example.com?subject=PolyRealm%20feedback`.
- `DEV_MODE` — developer tools (reveal map, +gold). Keep `false` for anything friends play.
