// Headless smoke test: plays PolyRealm on iPhone and iPad viewports with real
// touch input, checks save/continue and game over, and fails on any console error.
// Run: npm test   (needs Google Chrome; set CHROME_PATH if it isn't found)
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');

const CHROME = process.env.CHROME_PATH || [
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
].find(p => fs.existsSync(p));
const URL = 'file://' + path.resolve(process.env.POLYREALM_FILE || path.join(__dirname, '../web/index.html'));
const SHOTS = require('./shots').shotsDir('smoke');

const DEVICES = [
  { name: 'iphone', viewport: { width: 390, height: 844 }, dpr: 3 },
  { name: 'ipad-landscape', viewport: { width: 1366, height: 1024 }, dpr: 2 }
];

function check(cond, msg) {
  if (!cond) throw new Error('FAILED: ' + msg);
  console.log('  ok -', msg);
}

// CSS-pixel screen position of a tile's centre
const tileScreen = (page, x, y) => page.evaluate(([x, y]) => {
  const p = gridToScreen(x, y);
  const z = state.camera.zoom;
  return { x: (p.x + state.camera.x) * z + view.w / 2, y: (p.y + tileYOffset(state.map[y][x]) + state.camera.y) * z + view.h / 2 };
}, [x, y]);

async function touch(cdp, type, points) {
  await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((p, i) => ({ x: p.x, y: p.y, id: i })) });
}

async function run(browser, device, map) {
  console.log(`\n${device.name} / ${map}`);
  const context = await browser.newContext({ viewport: device.viewport, deviceScaleFactor: device.dpr, hasTouch: true, isMobile: device.name === 'iphone' });
  const page = await context.newPage();
  const errors = [];
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(e.message));
  page.on('dialog', d => d.accept());
  const cdp = await context.newCDPSession(page);
  const shot = n => page.screenshot({ path: `${SHOTS}/${device.name}-${map}-${n}.png` });
  // Seeded maps and AI, so a run is repeatable (SMOKE_SEED picks another world)
  await page.addInitScript(seed => {
    let t = seed >>> 0;
    Math.random = () => { t += 0x6D2B79F5; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
  }, Number(process.env.SMOKE_SEED || 11));

  await page.goto(URL);
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('polyrealm.prefs', JSON.stringify({ lang: 'en', langChosen: true })); });
  await page.reload();
  await shot('1-launcher');
  await page.tap('#btn-open-launcher');
  await page.tap(`.map-card[data-map=${map}]`);
  // Tapping a map card lower down scrolls the sheet; scrolled back up, the title must be fully on screen
  check(await page.evaluate(() => { document.getElementById('setup-screen').scrollTop = 0; document.querySelector('#setup-screen .setup-container').scrollIntoView({ block: 'start' }); return document.querySelector('#setup-screen .setup-container').getBoundingClientRect().top >= 0; }), 'setup screen title is reachable (not cut off at the top)');
  check(await page.evaluate(() => document.querySelector('[data-difficulty].selected').dataset.difficulty === 'easy'), 'Easy difficulty is selected by default');
  await shot('2-setup');
  await page.tap('#btn-start-battle');
  check(await page.evaluate(() => state.settings.difficulty === 'easy'), 'the new game uses Easy');
  await page.waitForTimeout(200);
  check(await page.evaluate(() => devicePixelRatio === view.dpr && canvas.width === Math.round(view.w * view.dpr)), 'canvas is sized for the Retina pixel ratio');

  check(await page.isVisible('#tutorial') && /capital/.test(await page.textContent('#tut-text')), 'first game starts the tutorial at step 1 (tap your capital)');
  // Tap the capital with a real touch -> city panel with training buttons
  const cap = await page.evaluate(() => state.cities[0]);
  let p = await tileScreen(page, cap.x, cap.y);
  await page.touchscreen.tap(p.x, p.y);
  check(await page.evaluate(c => state.selectedTile && state.selectedTile.x === c.x && state.selectedTile.y === c.y, cap), 'tap selects the capital tile');
  // Move the starting unit off the city first (it sits on the capital)
  const moves = await page.evaluate(() => state.validMoves);
  check(moves.length > 0, 'starting unit has legal moves');
  p = await tileScreen(page, moves[0].x, moves[0].y);
  await page.touchscreen.tap(p.x, p.y);
  check(await page.evaluate(m => state.units.some(u => u.owner === 0 && u.x === m.x && u.y === m.y), moves[0]), 'tap on a blue tile moves the unit');
  check(await page.evaluate(() => anims.some(a => a.kind === 'move')), 'the move is animated');
  check(await page.evaluate(() => tutorialStep === 2), 'tutorial advances by itself after tapping the capital and moving');
  await page.tap('#btn-tut-next');
  check(await page.evaluate(() => /Research/.test(document.getElementById('tut-text').textContent)), 'tutorial step 4 points at Research');
  p = await tileScreen(page, cap.x, cap.y);
  await page.touchscreen.tap(p.x, p.y);
  const btnBox = await page.locator('#sel-actions .act-btn').first().boundingBox();
  check(btnBox && btnBox.height >= 44, `action buttons are at least 44px tall (${btnBox && btnBox.height})`);
  await page.locator('#sel-actions .act-btn').first().tap();
  check(await page.evaluate(() => state.units.filter(u => u.owner === 0).length === 2), 'training a Warrior adds a unit');
  await shot('3-trained');

  // Research a tech through the Research screen
  await page.evaluate(() => { state.players[0].gold = Math.max(state.players[0].gold, 10); updateHUD(); });
  await page.tap('#btn-research');
  await page.tap('.tech-node.available');
  const techsBefore = await page.evaluate(() => state.players[0].techs.length);
  await page.tap('#btn-do-research');
  check(await page.evaluate(n => state.players[0].techs.length === n + 1, techsBefore), 'researching a tech from the Research screen unlocks it');
  await shot('3b-research');
  await page.tap('#btn-research-close');

  // Next unit selects a unit that can still act; End Turn shows a summary
  const readyBefore = await page.evaluate(() => readyUnits().length);
  check(readyBefore > 0 && await page.isVisible('#ready-count'), `ready-unit badge shows ${readyBefore}`);
  await page.tap('#btn-next-unit');
  check(await page.evaluate(() => !!state.selectedUnit && state.selectedUnit.owner === 0 && readyUnits().includes(state.selectedUnit)), 'Next unit selects one of your ready units');

  // City level-up: pick a reward in the city panel
  await page.evaluate(c => { const city = getCityAt(c.x, c.y); addCityPop(city, city.maxPop); }, cap);
  p = await tileScreen(page, cap.x, cap.y);
  await page.touchscreen.tap(p.x, p.y);
  if (await page.evaluate(c => !!getUnitAt(c.x, c.y), cap)) await page.touchscreen.tap(p.x, p.y); // a unit on the city: tap again is fine, the panel shows the unit
  await page.evaluate(c => { state.selectedUnit = null; state.selectedTile = state.map[c.y][c.x]; state.units = state.units.filter(u => !(u.x === c.x && u.y === c.y)); renderSelectionPanel(); }, cap);
  const incomeBefore = await page.evaluate(() => calculateIncome(0));
  await page.locator('#sel-actions .act-btn', { hasText: 'Workshop' }).tap();
  check(await page.evaluate(n => calculateIncome(0) === n + 1, incomeBefore), 'choosing the Workshop city reward adds +1 gold per turn');


  // Build a farm on our own plains through the panel
  const farmTile = await page.evaluate(() => {
    state.players[0].gold = Math.max(state.players[0].gold, 2);
    const t = state.map.flat().find(t => t.owner === 0 && !getUnitAt(t.x, t.y) && harvestKind(t) && harvestKind(t).tech === 'farming');
    state.selectedUnit = null; // a tap on a blue tile would move the selected unit instead
    if (t) selectTile(t.x, t.y);
    return t && { x: t.x, y: t.y, label: harvestKind(t).label };
  });
  if (farmTile) {
    const pop0 = await page.evaluate(() => state.cities[0].pop + state.cities[0].level * 100);
    await page.evaluate(() => { const el = document.getElementById('tutorial'); if (el) el.style.pointerEvents = 'none'; });
    await page.locator('#sel-actions .act-btn', { hasText: /Farm|Bauernhof/ }).tap();
    const after = await page.evaluate(t => ({ farm: state.map[t.y][t.x].farm, pop: state.cities[0].pop + state.cities[0].level * 100 }), farmTile);
    check(after.farm && after.pop > pop0, 'Build Farm button farms the tile and grows the city');
  }

  // No path through water
  check(await page.evaluate(() => state.units.every(u => getReachableTiles(u).every(t => state.map[t.y][t.x].terrain !== 'water' && !getUnitAt(t.x, t.y)))), 'reachable tiles never include water or occupied tiles');

  // Drag pan
  const cam0 = await page.evaluate(() => ({ ...state.camera }));
  // Drag on open map: the upper third, clear of the bottom sheet
  const c = { x: device.viewport.width / 2, y: device.viewport.height * 0.3 };
  await touch(cdp, 'touchStart', [c]);
  for (let i = 1; i <= 5; i++) await touch(cdp, 'touchMove', [{ x: c.x + i * 20, y: c.y + i * 10 }]);
  await touch(cdp, 'touchEnd', []);
  const cam1 = await page.evaluate(() => ({ ...state.camera }));
  check(cam1.x !== cam0.x && cam1.zoom === cam0.zoom, 'one-finger drag pans the map');

  // Pinch zoom out
  await touch(cdp, 'touchStart', [{ x: c.x - 80, y: c.y }, { x: c.x + 80, y: c.y }]);
  for (let i = 1; i <= 5; i++) await touch(cdp, 'touchMove', [{ x: c.x - 80 + i * 10, y: c.y }, { x: c.x + 80 - i * 10, y: c.y }]);
  await touch(cdp, 'touchEnd', []);
  const cam2 = await page.evaluate(() => ({ ...state.camera }));
  check(cam2.zoom < cam1.zoom, `pinch zooms (${cam1.zoom.toFixed(2)} -> ${cam2.zoom.toFixed(2)})`);
  await page.tap('#btn-center');

  // Save survives closing the app (checked after 2 quiet turns)
  await page.tap('#btn-end-turn');
  check(await page.evaluate(() => !document.getElementById('turn-summary').hidden && /gold/.test(document.getElementById('ts-list').textContent)), 'End Turn shows a turn summary with the gold earned');
  await page.waitForTimeout(350);
  check(await page.evaluate(() => { const r = document.getElementById('turn-summary').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }), 'turn summary fits on screen');
  await shot('3c-turn-summary');
  await page.tap('#btn-end-turn');
  const before = await page.evaluate(() => ({ turn: state.turn, units: state.units.length, over: state.gameOver }));
  await page.reload();
  check(await page.isVisible('#btn-continue'), 'launcher offers Continue after reopening (gameOver=' + before.over + ')');
  await page.tap('#btn-continue');
  const after = await page.evaluate(() => ({ turn: state.turn, units: state.units.length }));
  check(after.turn === before.turn && after.units === before.units, `game restored at turn ${after.turn}`);

  // Design checks: one-row top HUD, thumb-sized action bar, panel placement, no emoji
  const layout = await page.evaluate(() => {
    const tops = [...document.querySelector('.hud-top').children].filter(e => e.offsetParent).map(e => Math.round(e.getBoundingClientRect().top));
    return tops;
  }).then(async tops => {
    await page.evaluate(() => {
      const c = state.cities.find(c => c.owner === 0) || state.cities[0];
      state.selectedUnit = null; state.validMoves = [];
      selectTile(c.x, c.y);
    });
    await page.waitForTimeout(350); // let the sheet's slide-in finish
    return page.evaluate(tops => {
    const panel = document.getElementById('selection-panel').getBoundingClientRect();
    const endTurn = document.getElementById('btn-end-turn').getBoundingClientRect();
    const emoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(document.body.innerText);
    return { oneRow: new Set(tops).size === 1, endTurnH: endTurn.height, panel: { left: panel.left, right: panel.right, width: panel.width, bottom: panel.bottom }, endTurnTop: endTurn.top, emoji, vw: innerWidth };
    }, tops);
  });
  check(layout.oneRow, 'top HUD is a single row');
  check(layout.endTurnH >= 48, `End Turn is thumb-sized (${layout.endTurnH}px)`);
  check(!layout.emoji, 'no emoji left in the interface');
  if (device.name === 'iphone') check(layout.panel.width > layout.vw * 0.85 && layout.panel.bottom <= layout.endTurnTop, 'info panel is a bottom sheet above the action bar');
  else check(layout.panel.width <= 400 && layout.vw - layout.panel.right < 40, 'info panel is a side panel on iPad');

  // Play turns (random moves; the AI may legitimately win here)
  for (let t = 0; t < 12; t++) {
    await page.evaluate(() => {
      state.units.filter(u => u.owner === 0).forEach(u => {
        const m = getReachableTiles(u);
        if (m.length) moveUnit(u, m[Math.floor(Math.random() * m.length)].x, m[Math.floor(Math.random() * m.length)].y);
      });
    });
    if (await page.evaluate(() => state.gameOver)) break;
    await page.tap('#btn-end-turn');
  }
  const mid = await page.evaluate(() => ({
    turn: state.turn,
    aiUnits: state.units.filter(u => u.owner !== 0).length,
    aiCities: state.cities.filter(c => c.owner !== 0).length,
    aiCap: state.players.filter(p => p.id !== 0 && p.alive).reduce((sum, p) => sum + 2 + 2 * state.cities.filter(c => c.owner === p.id).length, 0),
    territoryOk: state.cities.every(c => state.map[c.y][c.x].owner === c.owner)
  }));
  check(await page.evaluate(() => state.map.flat().some(t => t.farm && t.owner !== 0) || state.cities.some(c => c.owner !== 0 && (c.level > 1 || c.pop > 0))), 'AI harvests resources to grow its cities');
  check(mid.territoryOk, 'every city tile belongs to its city owner');
  check(mid.aiUnits <= mid.aiCap + 3, `AI army stays capped (${mid.aiUnits} units, cap ${mid.aiCap}, ${mid.aiCities} AI cities)`);
  await shot('4-midgame');

  // HUD stays on screen
  const overflow = await page.evaluate(() => [...document.querySelectorAll('#hud button, #hud .stat, #hud .realm-chip, #hud .stats')].filter(e => { const r = e.getBoundingClientRect(); return r.right > innerWidth + 1 || r.left < -1 || r.bottom > innerHeight + 1; }).length);
  check(overflow === 0, 'no HUD element overflows the screen');


  // Settings: colour-blind palette and text size change the real UI, and persist
  await page.tap('#btn-menu');
  await page.tap('#btn-menu-settings');
  const realmBefore = await page.evaluate(() => state.players[0].faction.color);
  await page.tap('#set-colorblind');
  await page.tap('#textscale-seg [data-ts="1.3"]');
  const pref = await page.evaluate(() => ({ color: state.players[0].faction.color, fs: getComputedStyle(document.querySelector('.stat b')).fontSize, saved: JSON.parse(localStorage.getItem(PREFS_KEY)) }));
  check(pref.color !== realmBefore && pref.saved.colorblind === true, `colour-blind palette recolours your realm (${realmBefore} -> ${pref.color}) and is saved`);
  check(pref.saved.textScale === 1.3, `text size Larger is saved (stat font ${pref.fs})`);
  await page.tap('#set-colorblind');
  await page.tap('#textscale-seg [data-ts="1"]');
  await page.tap('#btn-settings-close');

  // Menu -> Back to game keeps the game
  if (await page.evaluate(() => !!state.gameOver)) { // the AI won the random game: start a fresh one
    await page.tap('#btn-play-again');
    await page.tap('#btn-start-battle');
  }
  await page.tap('#btn-menu');
  check(await page.isVisible('#menu-screen'), 'Menu opens the menu sheet');
  await page.tap('#btn-menu-new');
  await page.tap('#btn-setup-cancel');
  check(await page.evaluate(() => document.getElementById('hud').style.display === 'flex' && !!state.map.length), 'Menu -> Back to game keeps the current game');

  // Defeat: an AI unit takes the human's last city during the AI turn
  await page.evaluate(() => {
    state.cities.filter(c => c.owner === 0).slice(1).forEach(c => { c.owner = 1; });
    const home = state.cities.find(c => c.owner === 0);
    state.units = state.units.filter(u => !(u.x === home.x && u.y === home.y));
    spawnUnit(1, 'warrior', home.x, home.y);
    state.players[1].alive = true;
  });
  await page.tap('#btn-end-turn');
  check(await page.evaluate(() => state.gameOver === 'defeat'), 'losing your last city to the AI ends the game in defeat');
  check(await page.isVisible('#gameover-screen'), 'defeat screen is shown');
  await shot('5-defeat');

  // Victory: start again and capture every enemy city
  await page.tap('#btn-play-again');
  await page.tap('#btn-start-battle');
  await page.evaluate(() => {
    const me = state.units.find(u => u.owner === 0);
    state.cities.filter(c => c.owner !== 0).forEach(c => { me.moved = false; me.attacked = false; captureCity(me, c); });
    renderSelectionPanel();
    if (state.gameOver) showGameOver();
  });
  check(await page.evaluate(() => state.gameOver === 'victory'), 'capturing every rival city wins');
  await shot('6-victory');

  check(errors.length === 0, 'zero console errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await context.close();
}

// With "Reduce Motion" on, the game must not animate
async function reducedMotion(browser) {
  console.log('\nreduced motion');
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.addInitScript(() => localStorage.setItem('polyrealm.prefs', JSON.stringify({ lang: 'en', langChosen: true, tutorialDone: true, tips: false })));
  await page.goto(URL);
  await page.click('#btn-open-launcher');
  await page.click('#btn-start-battle');
  const r = await page.evaluate(() => {
    const u = state.units.find(u => u.owner === 0);
    const m = getReachableTiles(u)[0];
    moveUnit(u, m.x, m.y);
    return anims.length;
  });
  check(r === 0, 'no animations when the device asks for reduced motion');
  await context.close();
}

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  let failed = false;
  for (const device of DEVICES) {
    for (const map of ['sw_mountains', 'continental']) {
      try { await run(browser, device, map); } catch (e) { failed = true; console.error(e.message); }
    }
  }
  try { await reducedMotion(browser); } catch (e) { failed = true; console.error(e.message); }
  await browser.close();
  console.log(failed ? '\nSOME CHECKS FAILED' : '\nALL CHECKS PASSED');
  process.exit(failed ? 1 : 0);
})();
