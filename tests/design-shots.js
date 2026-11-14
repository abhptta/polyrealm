// Takes the same screens on iPhone and iPad with a fixed random seed, so
// before/after design screenshots are comparable.
// Run: node tests/design-shots.js before|after
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');
const prefix = process.argv[2] || 'after';
const CHROME = process.env.CHROME_PATH || ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => fs.existsSync(p));
const URL = 'file://' + path.resolve(__dirname, '../web/index.html');
const OUT = path.resolve(__dirname, 'screenshots/design');
const DEVICES = [
  { name: 'iphone', viewport: { width: 390, height: 844 }, dpr: 2, mobile: true },
  { name: 'ipad', viewport: { width: 1366, height: 1024 }, dpr: 1, mobile: false }
];
const SEED = `(() => { let s = 1234567; Math.random = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; })();`;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  const errors = [];
  for (const d of DEVICES) {
    const ctx = await browser.newContext({ viewport: d.viewport, deviceScaleFactor: d.dpr, hasTouch: true, isMobile: d.mobile, reducedMotion: 'reduce' });
    await ctx.addInitScript(SEED);
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('dialog', x => x.accept());
    const shot = async n => { await page.waitForTimeout(350); await page.screenshot({ path: `${OUT}/${prefix}-${d.name}-${n}.png` }); };
    await page.goto(URL);
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await shot('1-launcher');
    await page.click('#btn-open-launcher');
    await shot('2-setup');
    await page.click('#btn-start-battle');
    // Play 3 turns so there are explored tiles, borders and enemies
    for (let i = 0; i < 3; i++) {
      await page.evaluate(() => state.units.filter(u => u.owner === 0).forEach(u => { const m = getReachableTiles(u); if (m.length) moveUnit(u, m[0].x, m[0].y); }));
      await page.click('#btn-end-turn');
    }
    await page.evaluate(() => { state.map.forEach(r => r.forEach(t => { if (Math.abs(t.x - state.cities[0].x) < 7 && Math.abs(t.y - state.cities[0].y) < 7) t.explored = true; })); centerCameraOnCapital(); const u = state.units.find(u => u.owner === 0); selectTile(u.x, u.y); });
    await shot('3-unit-selected');
    await page.evaluate(() => { const c = state.cities[0]; state.selectedUnit = null; state.validMoves = []; selectTile(c.x, c.y); });
    await shot('4-city-panel');
    await page.evaluate(() => { const me = state.units.find(u => u.owner === 0) || (spawnUnit(0, 'warrior', state.cities[0].x, state.cities[0].y), state.units.at(-1)); state.cities.filter(c => c.owner !== 0).forEach(c => captureCity(me, c)); showGameOver(); });
    await shot('5-victory');
    await ctx.close();
  }
  await browser.close();
  console.log(errors.length ? 'ERRORS: ' + errors.join(' | ') : 'no console errors');
})();
