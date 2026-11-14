// Screenshots of the new features for review: node tests/feature-shots.js
// Writes tests/screenshots/features/*.png (iPhone 390x844 @3x unless noted).
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');
const CHROME = process.env.CHROME_PATH || ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => fs.existsSync(p));
const URL = 'file://' + path.resolve(__dirname, '../web/index.html');
const OUT = path.join(__dirname, 'screenshots/features');
fs.mkdirSync(OUT, { recursive: true });

const seed = () => { let s = 4242; Math.random = () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296); };

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('dialog', d => d.accept());
  await page.addInitScript(seed);
  await page.goto(URL);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  const shot = n => page.screenshot({ path: path.join(OUT, n + '.png') });

  // Difficulty + mode select
  await page.tap('#btn-open-launcher');
  await page.evaluate(() => document.querySelector('#difficulty-seg').scrollIntoView({ block: 'center' }));
  await shot('difficulty-select');

  // Tutorial, first step
  await page.tap('#btn-start-battle');
  await page.waitForTimeout(150);
  await shot('tutorial');

  // Tech tree
  await page.evaluate(() => { state.players[0].gold = 12; openResearch('dragonlore'); });
  await shot('tech-tree');
  await page.evaluate(() => { closeResearch(); endTutorial(); });

  // Elite units close up: own Spartan shield wall and Dragon, rival Spartan and Dragon
  await page.evaluate(() => {
    const c = state.cities[0];
    const at = (dx, dy) => ({ x: c.x + dx, y: c.y + dy });
    state.units = state.units.filter(u => u.owner !== 0);
    state.map.flat().forEach(t => { t.explored = true; });
    const place = (o, t, p) => { if (inBounds(p.x, p.y)) { state.map[p.y][p.x].terrain = TERRAIN.PLAINS; state.map[p.y][p.x].hasVillage = false; spawnUnit(o, t, p.x, p.y); } };
    place(0, 'spartan', at(1, 0)); place(0, 'warrior', at(1, 1)); place(0, 'dragon', at(0, 1));
    place(1, 'spartan', at(3, 1)); place(1, 'dragon', at(3, 0));
    state.camera.zoom = 2.5;
    const p = gridToScreen(c.x + 1, c.y + 1); state.camera.x = -p.x; state.camera.y = -p.y + 10;
    selectTile(c.x + 1, c.y); requestRender();
  });
  await page.waitForTimeout(200);
  await shot('spartan');
  await page.evaluate(() => { const d = state.units.find(u => u.type === 'dragon' && u.owner === 0); selectTile(d.x, d.y); });
  await page.waitForTimeout(200);
  await shot('dragon');
  await page.evaluate(() => openCodex());
  await shot('codex');
  await page.evaluate(() => { document.getElementById('codex-screen').style.display = 'none'; });

  // Animated frames (motion allowed): fire breath and shield bash
  await ctx.close();
  const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
  const p2 = await ctx2.newPage();
  p2.on('pageerror', e => errors.push(e.message));
  await p2.addInitScript(seed);
  await p2.goto(URL);
  await p2.evaluate(() => { localStorage.clear(); prefs.tutorialDone = true; initGame(); showScreen(null);
    const c = state.cities[0];
    state.units = []; state.map.flat().forEach(t => { t.explored = true; });
    [[1, 0], [3, 0], [3, 1], [4, 0], [2, 2], [3, 2]].forEach(([dx, dy]) => { const t = state.map[c.y + dy] && state.map[c.y + dy][c.x + dx]; if (t) { t.terrain = TERRAIN.PLAINS; t.hasVillage = false; } });
    spawnUnit(0, 'dragon', c.x + 1, c.y); spawnUnit(1, 'warrior', c.x + 3, c.y); spawnUnit(1, 'archer', c.x + 3, c.y + 1);
    spawnUnit(0, 'spartan', c.x + 2, c.y + 2); spawnUnit(1, 'knight', c.x + 3, c.y + 2);
    state.camera.zoom = 2.5; const p = gridToScreen(c.x + 2, c.y + 1); state.camera.x = -p.x; state.camera.y = -p.y; requestRender();
  });
  await p2.waitForTimeout(100);
  await p2.evaluate(() => { const c = state.cities[0]; attackTile(getUnitAt(c.x + 1, c.y), c.x + 3, c.y); });
  await p2.waitForTimeout(380);
  await p2.screenshot({ path: path.join(OUT, 'dragon-fire-breath.png') });
  await p2.waitForTimeout(1200);
  await p2.evaluate(() => { const c = state.cities[0]; attackTile(getUnitAt(c.x + 2, c.y + 2), c.x + 3, c.y + 2); });
  await p2.waitForTimeout(150);
  await p2.screenshot({ path: path.join(OUT, 'spartan-shield-bash.png') });

  await browser.close();
  if (errors.length) { console.error('console errors:', errors); process.exit(1); }
  console.log('wrote', fs.readdirSync(OUT).map(f => 'tests/screenshots/features/' + f).join('\n'));
})();
