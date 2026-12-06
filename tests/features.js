// End-to-end: catapult siege, city level-up, sound settings and the
// screen-reader friendly units/cities list, on an iPhone viewport with real
// taps. Saves feature screenshots. Fails on any console error or warning.
// Run: node tests/features.js   (part of npm test)
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');

const CHROME = process.env.CHROME_PATH || ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => fs.existsSync(p));
const URL = 'file://' + path.resolve(process.env.POLYREALM_FILE || path.join(__dirname, '../web/index.html'));
const SHOTS = require('./shots').shotsDir('features');

function check(cond, msg) {
  if (!cond) throw new Error('FAILED: ' + msg);
  console.log('  ok -', msg);
}

const tileScreen = (page, x, y) => page.evaluate(([x, y]) => {
  const p = gridToScreen(x, y);
  const z = state.camera.zoom;
  return { x: (p.x + state.camera.x) * z + view.w / 2, y: (p.y + tileYOffset(state.map[y][x]) + state.camera.y) * z + view.h / 2 };
}, [x, y]);

// Hold the animation clock at `ms` after now so a screenshot catches the effect mid-flight
const freezeClock = (page, ms) => page.evaluate(ms => {
  const real = performance.now.bind(performance), t = real() + ms;
  window.__realNow = real;
  performance.now = () => t;
  requestRender();
}, ms);
const thawClock = page => page.evaluate(() => { performance.now = window.__realNow; requestRender(); });

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    const errors = [];
    page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });
    page.on('pageerror', e => errors.push(e.message));
    console.log('catapult, level-up, sound and units list (iPhone)');
    await page.goto(URL);
    await page.evaluate(() => { localStorage.clear(); localStorage.setItem('polyrealm.prefs', JSON.stringify({ tutorialDone: true, tips: false, lang: 'en', langChosen: true })); });
    await page.reload();
    check(await page.evaluate(() => audio === null), 'no audio context before the first tap');
    await page.tap('#btn-open-launcher');
    await page.tap('.map-card[data-map=continental]');
    await page.tap('#btn-start-battle');
    check(await page.evaluate(() => audio !== null), 'the first tap unlocks sound');

    // ---- Catapult against a garrisoned enemy city ----
    const scene = await page.evaluate(() => {
      const target = state.cities.find(c => c.owner !== 0);
      const free = (x, y) => x >= 0 && y >= 0 && x < state.gridSize && y < state.gridSize && state.map[y][x].terrain !== TERRAIN.WATER && !getUnitAt(x, y) && !getCityAt(x, y);
      let spot = null;
      for (const d of [[-2, 1], [-1, 2], [2, -1], [1, 2], [-2, -1], [2, 1], [-1, -2], [1, -2], [-2, 0], [0, 2], [2, 0], [0, -2]]) {
        if (free(target.x + d[0], target.y + d[1])) { spot = { x: target.x + d[0], y: target.y + d[1] }; break; }
      }
      state.players[0].techs.push('farming', 'masonry', 'siegecraft');
      const garrison = getUnitAt(target.x, target.y);
      if (garrison) state.units = state.units.filter(u => u !== garrison);
      spawnUnit(target.owner, 'warrior', target.x, target.y);
      spawnUnit(0, 'catapult', spot.x, spot.y);
      for (let y = 0; y < state.gridSize; y++) for (let x = 0; x < state.gridSize; x++) if (chebyshev(x, y, target.x, target.y) <= 4) state.map[y][x].explored = true;
      target.level = 3; target.walls = true;
      const a = gridToScreen(spot.x, spot.y), b = gridToScreen(target.x, target.y);
      state.camera.x = -(a.x + b.x) / 2; state.camera.y = -(a.y + b.y) / 2 + 30; state.camera.zoom = 1.6;
      requestRender();
      return { spot, target: { x: target.x, y: target.y } };
    });
    await page.waitForTimeout(150);
    let p = await tileScreen(page, scene.spot.x, scene.spot.y);
    await page.touchscreen.tap(p.x, p.y);
    check(await page.evaluate(t => state.selectedUnit && state.selectedUnit.type === 'catapult' && state.validAttacks.some(a => a.x === t.x && a.y === t.y), scene.target), 'tapping the catapult offers the enemy city 2 tiles away as a target');
    const panel = await page.textContent('#sel-title');
    check(/Catapult/.test(panel), `the panel describes the catapult (${panel})`);
    const before = await page.evaluate(t => getUnitAt(t.x, t.y).hp, scene.target);
    p = await tileScreen(page, scene.target.x, scene.target.y);
    await page.touchscreen.tap(p.x, p.y);
    await freezeClock(page, 300);
    await page.waitForTimeout(120);
    await page.screenshot({ path: `${SHOTS}/catapult.png` });
    await thawClock(page);
    const after = await page.evaluate(t => (getUnitAt(t.x, t.y) ? getUnitAt(t.x, t.y).hp : 0), scene.target);
    check(before - after >= 6 && after > 0, `the stone hits the city's defender hard but does not one-shot it (${before} -> ${after} HP)`);
    check(await page.evaluate(() => !state.units.some(u => u.type === 'catapult' && u.owner === 0 && !u.attacked)), 'the catapult has used its attack');

    // ---- City level-up ----
    const lvl = await page.evaluate(() => {
      const c = state.cities.find(c => c.owner === 0 && c.isCapital);
      c.pop = c.maxPop - 1;
      state.camera.x = -gridToScreen(c.x, c.y).x; state.camera.y = -gridToScreen(c.x, c.y).y + 20; state.camera.zoom = 1.8;
      const from = c.level;
      addCityPop(c, 1);
      return { from, to: c.level };
    });
    await freezeClock(page, 520);
    await page.waitForTimeout(120);
    await page.screenshot({ path: `${SHOTS}/city-levelup.png` });
    await thawClock(page);
    check(lvl.to === lvl.from + 1, `the capital grows from level ${lvl.from} to ${lvl.to} with a level-up burst`);
    await page.evaluate(() => { document.querySelectorAll('.reward-modal, #reward-screen').forEach(el => { el.style.display = 'none'; }); });

    // ---- Sound settings ----
    await page.tap('#btn-menu');
    await page.tap('#btn-menu-settings');
    check(await page.getAttribute('#set-sound', 'aria-checked') === 'true', 'Settings shows sound on by default');
    await page.tap('#set-sound');
    const off = await page.evaluate(() => ({ pref: JSON.parse(localStorage.getItem('polyrealm.prefs')).sound, slider: document.getElementById('set-volume').disabled }));
    check(off.pref === false && off.slider, 'turning sound off is saved and disables the volume slider');
    await page.tap('#set-sound');
    await page.fill('#set-volume', '25');
    await page.dispatchEvent('#set-volume', 'change');
    check(await page.evaluate(() => JSON.parse(localStorage.getItem('polyrealm.prefs')).volume === 0.25 && Math.abs(audio.master.gain.value - 0.25) < 0.01), 'volume 25% is saved and applied to the mixer');
    await page.tap('#btn-settings-close');

    // ---- Units and cities list ----
    await page.tap('#btn-menu');
    await page.tap('#btn-realm-list');
    check(await page.isVisible('#realm-list-screen') && !(await page.isVisible('#menu-screen')), 'the units and cities list opens from the menu');
    const list = await page.evaluate(() => [...document.querySelectorAll('#realm-list-body .list-item')].map(b => ({ text: b.innerText, tag: b.tagName })));
    check(list.length >= 3 && list.every(i => i.tag === 'BUTTON'), `every entry is a real button (${list.length} entries)`);
    check(list.some(i => /Catapult, done/.test(i.text)) && list.some(i => /level \d/.test(i.text)), 'units show their status and cities their level');
    check(await page.evaluate(() => document.activeElement && document.activeElement.classList.contains('list-item')), 'focus moves into the list for VoiceOver');
    await page.screenshot({ path: `${SHOTS}/units-list.png` });
    // Select a ready unit from the list, then move it from the list
    const ready = page.locator('#realm-list-body .list-item', { hasText: 'ready' }).first();
    await ready.tap();
    check(await page.evaluate(() => state.selectedUnit && state.selectedUnit.owner === 0), 'choosing a unit selects it on the map');
    await page.tap('#btn-menu');
    await page.tap('#btn-realm-list');
    const move = page.locator('#realm-list-body .list-item', { hasText: 'Move ' }).first();
    const moveText = await move.innerText();
    const was = await page.evaluate(() => ({ x: state.selectedUnit.x, y: state.selectedUnit.y, id: state.selectedUnit.id }));
    await move.tap();
    const now = await page.evaluate(id => { const u = state.units.find(u => u.id === id); return { x: u.x, y: u.y }; }, was.id);
    check(now.x !== was.x || now.y !== was.y, `"${moveText.split('\n')[0]}" moves the unit without touching the map`);
    check(await page.isVisible('#realm-list-screen'), 'the list stays open after a move so play can continue');
    await page.tap('#btn-list-close');

    check(errors.length === 0, 'zero console errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
    console.log('\nFEATURE CHECKS PASSED');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e.message); process.exit(1); });
