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
  // Opponents picker (all nine rivals) and Extreme
  await page.tap('#opponents-seg [data-opponents="9"]');
  await page.evaluate(() => document.querySelector('#opponents-seg').scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(200);
  await shot('opponents-picker');
  await page.tap('#difficulty-seg [data-difficulty="extreme"]');
  await page.evaluate(() => document.querySelector('#difficulty-seg').scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(200);
  await shot('extreme-setup');
  await page.tap('#difficulty-seg [data-difficulty="easy"]');
  await page.tap('#opponents-seg [data-opponents="3"]');

  // Realm select: all ten realms, a new one picked
  await page.evaluate(() => document.querySelector('.faction-card[data-realm=samurai]').scrollIntoView({ block: 'center' }));
  await page.tap('.faction-card[data-realm=samurai]');
  await page.waitForTimeout(300);
  await shot('realm-select');
  await page.tap('.faction-card[data-realm=gondor]');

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

  // The four new foot soldiers, each selected beside a rival of the same kind
  await page.evaluate(() => { prefs.tips = false; if (typeof hideTip === 'function') hideTip(); });
  for (const type of ['spearman', 'swordsman', 'axeman', 'berserker']) {
    await page.evaluate(type => {
      const c = state.cities[0];
      state.units = state.units.filter(u => chebyshev(u.x, u.y, c.x, c.y) > 4);
      const place = (o, t, x, y) => { if (inBounds(x, y)) { state.map[y][x].terrain = TERRAIN.PLAINS; state.map[y][x].hasVillage = false; spawnUnit(o, t, x, y); } };
      place(0, type, c.x + 1, c.y); place(0, 'warrior', c.x + 1, c.y + 1); place(1, type, c.x + 2, c.y); place(1, 'archer', c.x + 2, c.y + 1);
      state.camera.zoom = 2.6;
      const p = gridToScreen(c.x + 1.5, c.y + 0.5); state.camera.x = -p.x; state.camera.y = -p.y + 10;
      selectTile(c.x + 1, c.y); requestRender();
    }, type);
    await page.waitForTimeout(200);
    await shot('unit-' + type);
  }
  await page.evaluate(() => { state.selectedUnit = null; state.selectedTile = null; openCodex(); });
  await shot('codex');
  // The two strongest units in the Codex: Spartan and Dragon with cost, tech and city level
  await page.evaluate(() => { const row = [...document.querySelectorAll('#codex-screen .codex-row')].find(r => /Spartan/.test(r.querySelector('b').textContent)); row.scrollIntoView({ block: 'start' }); });
  await page.waitForTimeout(150);
  await shot('codex-spartan-dragon');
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

  await ctx2.close();

  // A premium premade world, whole board (landscape)
  const ctx3 = await browser.newContext({ viewport: { width: 932, height: 430 }, deviceScaleFactor: 2 });
  const p3 = await ctx3.newPage();
  p3.on('pageerror', e => errors.push(e.message));
  await p3.addInitScript(seed);
  await p3.goto(URL);
  await p3.evaluate(() => {
    localStorage.clear(); prefs.tutorialDone = true; prefs.tips = false;
    selectedMapMode = 'crown'; Object.assign(setupSettings, { opponents: 5 }); initGame(); showScreen(null);
    state.map.flat().forEach(t => { t.explored = true; });
    const n = state.gridSize; centerCameraOn(n / 2 - 0.5, n / 2 - 0.5); state.camera.zoom = 0.42; requestRender();
  });
  await p3.waitForTimeout(900);
  await p3.evaluate(() => { document.getElementById('toast').style.opacity = '0'; });
  await p3.waitForTimeout(400);
  await p3.screenshot({ path: path.join(OUT, 'premade-crown.png') });
  await p3.evaluate(() => {
    selectedMapMode = 'greatwall'; initGame(); showScreen(null);
    state.map.flat().forEach(t => { t.explored = true; });
    const n = state.gridSize; centerCameraOn(n / 2 - 0.5, n / 2 - 0.5); state.camera.zoom = 0.42; requestRender();
  });
  await p3.waitForTimeout(900);
  await p3.evaluate(() => { document.getElementById('toast').style.opacity = '0'; });
  await p3.waitForTimeout(400);
  await p3.screenshot({ path: path.join(OUT, 'premade-greatwall.png') });
  // The pass up close
  await p3.evaluate(() => { const n = state.gridSize; state.camera.zoom = 1.3; centerCameraOn(n / 2 - 0.5, 11); requestRender(); });
  await p3.waitForTimeout(500);
  await p3.screenshot({ path: path.join(OUT, 'greatwall-pass.png') });

  // Structures: a ruined city before and after its revival (phone, motion allowed)
  const ctx4 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
  const p4 = await ctx4.newPage();
  p4.on('pageerror', e => errors.push(e.message));
  await p4.addInitScript(seed);
  await p4.goto(URL);
  await p4.evaluate(() => {
    localStorage.clear(); prefs.tutorialDone = true; prefs.tips = false; initGame(); showScreen(null);
    const c = state.cities[0];
    state.map.flat().forEach(t => { t.cityRuin = false; t.explored = true; });
    const x = Math.min(state.gridSize - 2, c.x + 4), y = c.y;
    const t = state.map[y][x]; t.terrain = TERRAIN.PLAINS; t.hasVillage = false; t.ruins = false; t.cityRuin = true; nameCityRuin(t);
    state.units = state.units.filter(u => !(u.x === x && u.y === y));
    // a second, empty ruin next door shows the sprite
    const t2 = state.map[y + 1] && state.map[y + 1][x]; if (t2 && !getCityAt(x, y + 1)) { t2.terrain = TERRAIN.PLAINS; t2.hasVillage = false; t2.ruins = false; t2.cityRuin = true; nameCityRuin(t2); state.units = state.units.filter(u => !(u.x === x && u.y === y + 1)); }
    spawnUnit(0, 'warrior', x, y); state.players[0].gold = 9; updateHUD();
    window.__ruin = { x, y };
    state.camera.zoom = 2.6; centerCameraOn(x, y); selectTile(x, y); requestRender();
  });
  await p4.waitForTimeout(500);
  await p4.evaluate(() => { document.getElementById('toast').style.opacity = '0'; });
  await p4.screenshot({ path: path.join(OUT, 'ruin-before.png') });
  await p4.evaluate(() => { const b = [...document.querySelectorAll('#unit-panel button, #panel button, button')].find(e => /^.*Revive/.test(e.textContent)); b.click(); });
  await p4.waitForTimeout(700);
  await p4.screenshot({ path: path.join(OUT, 'ruin-revived.png') });
  // Battlefield: a fight on the mud promotes every unit on the patch
  await p4.evaluate(() => {
    initGame(); showScreen(null);
    const c = state.cities[0];
    state.map.flat().forEach(t => { t.explored = true; t.battlefield = false; });
    state.units = state.units.filter(u => chebyshev(u.x, u.y, c.x, c.y) > 6);
    const x0 = Math.min(state.gridSize - 4, c.x + 2), y0 = c.y;
    const mud = [[0, 0], [1, 0], [0, 1], [1, 1], [2, 1]];
    [...mud, [-1, 0], [-1, 1], [2, 0]].forEach(([dx, dy]) => { const t = state.map[y0 + dy][x0 + dx]; t.terrain = TERRAIN.PLAINS; t.hasVillage = false; t.ruins = false; t.cityRuin = false; });
    mud.forEach(([dx, dy]) => { state.map[y0 + dy][x0 + dx].battlefield = true; });
    spawnUnit(0, 'knight', x0, y0); spawnUnit(0, 'spearman', x0, y0 + 1); spawnUnit(0, 'archer', x0 + 1, y0 + 1);
    spawnUnit(1, 'swordsman', x0 + 1, y0); spawnUnit(1, 'warrior', x0 + 2, y0 + 1);
    window.__mud = { x0, y0 };
    state.selectedUnit = null; state.selectedTile = null; renderSelectionPanel();
    state.camera.zoom = 2.4; centerCameraOn(x0 + 0.5, y0 + 0.5); requestRender();
  });
  await p4.waitForTimeout(600);
  await p4.evaluate(() => { document.getElementById('toast').style.opacity = '0'; });
  await p4.screenshot({ path: path.join(OUT, 'battlefield-before.png') });
  await p4.evaluate(() => { const { x0, y0 } = window.__mud; attackTile(getUnitAt(x0, y0), x0 + 1, y0); });
  await p4.waitForTimeout(900);
  await p4.screenshot({ path: path.join(OUT, 'battlefield-promotion.png') });
  await p4.waitForTimeout(1500);
  await p4.evaluate(() => { const { x0, y0 } = window.__mud; selectTile(x0, y0 + 1); });
  await p4.waitForTimeout(300);
  await p4.screenshot({ path: path.join(OUT, 'battlefield-veterans.png') });
  await ctx4.close();

  // End-of-game screen: score breakdown, chart and ranking after a played game
  const ctx5 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, reducedMotion: 'reduce' });
  const p5 = await ctx5.newPage();
  p5.on('pageerror', e => errors.push(e.message));
  await p5.addInitScript(seed);
  await p5.goto(URL);
  await p5.evaluate(() => {
    localStorage.clear(); prefs.tutorialDone = true; prefs.tips = false;
    selectedMapMode = 'continental'; Object.assign(setupSettings, { opponents: 4, size: 'm', difficulty: 'normal', mode: 'domination' });
    initGame(); showScreen(null);
    state.simulation = true; state.players[0].ai = 'hard'; // the AI plays our realm too, for 30 rounds
    for (let i = 0; i < 30 && state.players.filter(p => p.alive).length > 1; i++) {
      state.players.forEach(p => { if (p.alive) runAITurn(p.id); }); eliminateRealms(); finishRound();
    }
    delete state.players[0].ai; state.simulation = false;
    state.gameOver = 'victory'; showGameOver();
  });
  await p5.waitForTimeout(400);
  await p5.screenshot({ path: path.join(OUT, 'gameover-stats.png') });
  await p5.evaluate(() => { document.querySelector('.gameover-card').scrollTop = 400; });
  await p5.waitForTimeout(200);
  await p5.screenshot({ path: path.join(OUT, 'gameover-ranking.png') });
  await ctx5.close();

  // Launcher with the Daily Realm, the achievements screen, and today's daily world
  const ctx6 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, reducedMotion: 'reduce' });
  const p6 = await ctx6.newPage();
  p6.on('pageerror', e => errors.push(e.message));
  await p6.addInitScript(seed);
  await p6.addInitScript(() => {
    localStorage.setItem('polyrealm.prefs', JSON.stringify({ tutorialDone: true, tips: false, lang: 'en', langChosen: true }));
  });
  await p6.goto(URL);
  await p6.waitForTimeout(1200);
  await p6.evaluate(() => {
    localStorage.setItem(APP_CONFIG.SAVE_KEY + '.achievements', JSON.stringify({ settler: '2026-11-20', reviver: '2026-11-21', veteran: '2026-11-21', mud: '2026-11-22', dragon: '2026-11-22', conqueror: '2026-11-22', hard: '2026-11-22' }));
    localStorage.setItem(APP_CONFIG.SAVE_KEY + '.daily', JSON.stringify({ [dailyKey()]: 2310 }));
    refreshLauncher();
  });
  await p6.waitForTimeout(300);
  await p6.screenshot({ path: path.join(OUT, 'launcher-daily.png') });
  await p6.evaluate(() => openAchievements());
  await p6.waitForTimeout(300);
  await p6.screenshot({ path: path.join(OUT, 'achievements.png') });
  await p6.evaluate(() => { document.getElementById('ach-screen').style.display = 'none'; prefs.tutorialDone = true; prefs.tips = false; document.getElementById('btn-daily').click(); });
  await p6.waitForTimeout(700);
  await p6.screenshot({ path: path.join(OUT, 'daily-start.png') });
  await ctx6.close();

  await browser.close();
  if (errors.length) { console.error('console errors:', errors); process.exit(1); }
  console.log('wrote', fs.readdirSync(OUT).map(f => 'tests/screenshots/features/' + f).join('\n'));
})();
