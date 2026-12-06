// End-to-end: Shattered Isles, harbour, warship, boats, a sea battle, live fog
// of war and contextual tips, on an iPhone viewport with real taps. Saves the
// port, naval-battle, fog-of-war and tips screenshots. Fails on any console error.
// Run: node tests/seas.js   (part of npm test)
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');

const CHROME = process.env.CHROME_PATH || ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => fs.existsSync(p));
const URL = 'file://' + path.resolve(process.env.POLYREALM_FILE || path.join(__dirname, '../web/index.html'));
const SHOTS = require('./shots').shotsDir('seas');

function check(cond, msg) {
  if (!cond) throw new Error('FAILED: ' + msg);
  console.log('  ok -', msg);
}
const tileScreen = (page, x, y) => page.evaluate(([x, y]) => {
  const p = gridToScreen(x, y);
  const z = state.camera.zoom;
  return { x: (p.x + state.camera.x) * z + view.w / 2, y: (p.y + tileYOffset(state.map[y][x]) + state.camera.y) * z + view.h / 2 };
}, [x, y]);
const tapTile = async (page, t) => { const p = await tileScreen(page, t.x, t.y); await page.touchscreen.tap(p.x, p.y); await page.waitForTimeout(60); };
const freezeClock = (page, ms) => page.evaluate(ms => {
  const real = performance.now.bind(performance), t = real() + ms;
  window.__realNow = real;
  performance.now = () => t;
  requestRender();
}, ms);
const thawClock = page => page.evaluate(() => { performance.now = window.__realNow; requestRender(); });
const settle = page => page.waitForTimeout(260); // the terrain cache re-renders at the exact zoom
// Toasts fade after a few seconds; the test is faster, so clear them before a shot
const clearToasts = page => page.evaluate(() => document.querySelectorAll('.toast').forEach(t => { t.style.opacity = '0'; }));

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    const errors = [];
    page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });
    page.on('pageerror', e => errors.push(e.message));
    console.log('Shattered Isles: harbour, warship, boats, sea battle, fog and tips (iPhone)');
    await page.goto(URL);
    await page.evaluate(() => { localStorage.clear(); localStorage.setItem('polyrealm.prefs', JSON.stringify({ tutorialDone: true, tips: false, lang: 'en', langChosen: true })); });
    await page.reload();
    await page.tap('#btn-open-launcher');
    await page.tap('.map-card[data-map=archipelago]');
    // A seeded random source, so the islands (and the AI) are the same every run
    await page.evaluate(seed => {
      let t = seed >>> 0;
      Math.random = () => { t += 0x6D2B79F5; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
    }, Number(process.env.SEAS_SEED || 7));
    await page.tap('#btn-start-battle');
    check(await page.evaluate(() => state.mapMode === 'archipelago'), 'a Shattered Isles game starts');
    check(await page.evaluate(() => {
      const mine = state.cities.find(c => c.owner === 0);
      return state.cities.filter(c => c.isCapital && c.owner !== 0).every(c => landmass(c.x, c.y) !== landmass(mine.x, mine.y));
    }), 'every rival capital is on another island');

    // ---- Harbour: Seafaring, then Build Harbour on a water tile in our borders ----
    const port = await page.evaluate(() => {
      const cap = state.cities.find(c => c.owner === 0 && c.isCapital);
      state.players[0].techs.push('forestry', 'seafaring');
      state.players[0].gold = 60;
      const N = state.gridSize, water = [];
      // The harbour needs a free land tile beside it for the boarding warrior
      const freeLand = (x, y) => inBounds(x, y) && !isWater(x, y) && !getUnitAt(x, y) && !getCityAt(x, y);
      const hasShore = (x, y) => [-1, 0, 1].some(dy => [-1, 0, 1].some(dx => freeLand(x + dx, y + dy)));
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (isWater(x, y) && chebyshev(x, y, cap.x, cap.y) <= 2 && hasShore(x, y)) water.push({ x, y });
      const sea = (x, y) => { let n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (inBounds(x + dx, y + dy) && isWater(x + dx, y + dy)) n++; return n; };
      water.sort((a, b) => sea(b.x, b.y) - sea(a.x, a.y) || chebyshev(a.x, a.y, cap.x, cap.y) - chebyshev(b.x, b.y, cap.x, cap.y));
      const h = water[0];
      state.map[h.y][h.x].owner = 0; state.map[h.y][h.x].fish = false; state.map[h.y][h.x].explored = true;
      // A land tile next to the harbour for the boarding unit
      let shore = null;
      for (let dy = -1; dy <= 1 && !shore; dy++) for (let dx = -1; dx <= 1 && !shore; dx++) {
        const x = h.x + dx, y = h.y + dy;
        if (inBounds(x, y) && !isWater(x, y) && !getUnitAt(x, y) && !getCityAt(x, y)) shore = { x, y };
      }
      // The city's training panel needs the capital free: the starting unit steps off
      const sitter = getUnitAt(cap.x, cap.y);
      if (sitter) {
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const x = cap.x + dx, y = cap.y + dy;
          if (getUnitAt(cap.x, cap.y) === sitter && inBounds(x, y) && !isWater(x, y) && !getUnitAt(x, y) && !(shore && shore.x === x && shore.y === y)) { sitter.x = x; sitter.y = y; }
        }
      }
      // Centre between harbour and capital so neither sits under the top bar or the bottom buttons
      const p = gridToScreen((h.x + cap.x) / 2, (h.y + cap.y) / 2);
      state.camera.x = -p.x; state.camera.y = -p.y + 40; state.camera.zoom = 1.5;
      requestRender();
      return { h, cap: { x: cap.x, y: cap.y }, shore };
    });
    await settle(page);
    await tapTile(page, port.h);
    await page.locator('#selection-panel button', { hasText: 'Build Harbour' }).tap();
    check(await page.evaluate(h => state.map[h.y][h.x].harbour === true, port.h), 'Build Harbour turns the water tile into a harbour');

    // Launch a warship at the harbour, sail it out, then board a warrior there
    await tapTile(page, port.cap);
    await page.locator('#selection-panel button', { hasText: 'Warship' }).tap();
    const ship = await page.evaluate(h => { const u = getUnitAt(h.x, h.y); return u && { id: u.id, type: u.type }; }, port.h);
    check(ship && ship.type === 'warship', 'the capital launches a warship at the harbour');
    const out = await page.evaluate(h => {
      const u = getUnitAt(h.x, h.y); u.moved = false;
      const c = gridToScreen(h.x, h.y); state.camera.x = -c.x; state.camera.y = -c.y + 40; requestRender(); // the sea in view
      selectTile(h.x, h.y);
      // Farthest explored open water (unexplored tiles take no taps) that is not under the bottom panel or the top bar
      const sy = m => (gridToScreen(m.x, m.y).y + state.camera.y) * state.camera.zoom + view.h / 2;
      const t = state.validMoves.filter(m => isWater(m.x, m.y) && state.map[m.y][m.x].explored && sy(m) > 140 && sy(m) < view.h * 0.55)
        .sort((a, b) => chebyshev(b.x, b.y, h.x, h.y) - chebyshev(a.x, a.y, h.x, h.y))[0];
      state.selectedTile = null; state.selectedUnit = null; state.validMoves = []; state.validAttacks = [];
      return t;
    }, port.h);
    await tapTile(page, port.h);
    await tapTile(page, out);
    check(await page.evaluate(([id, t]) => { const u = state.units.find(u => u.id === id); return u.x === t.x && u.y === t.y && isWater(u.x, u.y); }, [ship.id, out]), 'the warship sails out onto open water');
    await page.evaluate(s => { spawnUnit(0, 'warrior', s.x, s.y); }, port.shore);
    await tapTile(page, port.shore);
    await tapTile(page, port.h);
    check(await page.evaluate(h => { const u = getUnitAt(h.x, h.y); return !!(u && u.owner === 0 && afloat(u) && u.land && u.land.name === 'Warrior'); }, port.h), 'a warrior that steps onto the harbour boards a boat');
    await page.evaluate(() => { state.selectedTile = null; state.selectedUnit = null; state.validMoves = []; state.validAttacks = []; renderSelectionPanel(); requestRender(); });
    await settle(page);
    await clearToasts(page);
    await page.screenshot({ path: `${SHOTS}/port.png` });

    // ---- Sea battle: an enemy boat comes within range of the warship ----
    const battle = await page.evaluate(([id, h]) => {
      const w = state.units.find(u => u.id === id);
      const N = state.gridSize;
      let spot = null;
      for (const d of [2, 1]) {
        for (let y = 0; y < N && !spot; y++) for (let x = 0; x < N && !spot; x++) {
          if (isWater(x, y) && chebyshev(x, y, w.x, w.y) === d && !(x === h.x && y === h.y) && !getUnitAt(x, y)) spot = { x, y };
        }
      }
      const foe = state.players.findIndex((p, i) => i !== 0 && p.alive);
      spawnUnit(foe, 'warrior', spot.x, spot.y);
      embark(getUnitAt(spot.x, spot.y));
      w.moved = false; w.attacked = false;                  // a new turn for the warship
      const a = gridToScreen(w.x, w.y), b = gridToScreen(spot.x, spot.y);
      state.camera.x = -(a.x + b.x) / 2; state.camera.y = -(a.y + b.y) / 2 + 30; state.camera.zoom = 1.7;
      requestRender();
      return { w: { x: w.x, y: w.y }, spot };
    }, [ship.id, port.h]);
    await settle(page);
    await tapTile(page, battle.w);
    check(await page.evaluate(s => state.validAttacks.some(a => a.x === s.x && a.y === s.y), battle.spot), `the warship can fire on the enemy boat ${Math.max(Math.abs(battle.spot.x - battle.w.x), Math.abs(battle.spot.y - battle.w.y))} tile(s) away`);
    const hpBefore = await page.evaluate(s => getUnitAt(s.x, s.y).hp, battle.spot);
    await tapTile(page, battle.spot);
    await freezeClock(page, 260);
    await page.waitForTimeout(120);
    await clearToasts(page);
    await page.screenshot({ path: `${SHOTS}/naval-battle.png` });
    await thawClock(page);
    const hpAfter = await page.evaluate(s => (getUnitAt(s.x, s.y) ? getUnitAt(s.x, s.y).hp : 0), battle.spot);
    check(hpAfter < hpBefore, `the shot hits the boat (${hpBefore} -> ${hpAfter} HP)`);

    // ---- Fog of war: an enemy on remembered (dimmed) land stays hidden ----
    const fog = await page.evaluate(() => {
      const N = state.gridSize, cap = state.cities.find(c => c.owner === 0 && c.isCapital);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (chebyshev(x, y, cap.x, cap.y) <= 6) state.map[y][x].explored = true;
      let spot = null;
      for (let y = 0; y < N && !spot; y++) for (let x = 0; x < N && !spot; x++) {
        if (!isWater(x, y) && state.map[y][x].explored && !canSee(0, x, y) && !getUnitAt(x, y) && !getCityAt(x, y) && chebyshev(x, y, cap.x, cap.y) <= 6) spot = { x, y };
      }
      const foe = state.players.findIndex((p, i) => i !== 0 && p.alive);
      spawnUnit(foe, 'knight', spot.x, spot.y);
      const p = gridToScreen(cap.x, cap.y);
      state.camera.x = -p.x; state.camera.y = -p.y + 30; state.camera.zoom = 0.9;
      state.selectedTile = null; state.selectedUnit = null; state.validMoves = []; state.validAttacks = [];
      renderSelectionPanel(); requestRender();
      return { spot, hidden: !visibleUnitAt(0, spot.x, spot.y) };
    });
    await settle(page);
    check(fog.hidden, 'an enemy knight on remembered land is out of sight');
    await clearToasts(page);
    await page.screenshot({ path: `${SHOTS}/fog-of-war.png` });
    await tapTile(page, fog.spot);
    check(await page.evaluate(() => !state.selectedUnit || state.selectedUnit.owner === 0), 'tapping where it hides does not reveal or select it');

    // ---- Tips: turned on again, the first one explains the islands ----
    await page.evaluate(() => { prefs.tips = true; prefs.tipsSeen = []; savePrefs(); state.selectedTile = null; state.selectedUnit = null; renderSelectionPanel(); });
    await page.waitForTimeout(300);
    check(await page.isVisible('#tip-card') && /Shattered Isles/.test(await page.textContent('#tip-title')), 'a one-time tip explains the Shattered Isles');
    await clearToasts(page);
    await page.screenshot({ path: `${SHOTS}/tips.png` });
    await page.tap('#btn-tip-ok');
    const next = await page.textContent('#tip-title');
    check(await page.isVisible('#tip-card') && next !== 'Shattered Isles', `"Got it" moves on to the next new thing (${next})`);
    await page.tap('#btn-tip-off');
    check(!(await page.isVisible('#tip-card')) && await page.evaluate(() => JSON.parse(localStorage.getItem('polyrealm.prefs')).tips === false), '"No more tips" hides the card and is saved');

    check(errors.length === 0, 'zero console errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
    console.log('\nSEA CHECKS PASSED');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e.message); process.exit(1); });
