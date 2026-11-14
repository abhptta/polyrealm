// Unit tests for the game rules. They call the real game functions inside
// headless Chrome (the game is classic browser scripts), one fresh page per test.
// Run: npm run test:unit
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');

const CHROME = process.env.CHROME_PATH || ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => fs.existsSync(p));
const URL = 'file://' + path.resolve(process.env.POLYREALM_FILE || path.join(__dirname, '../web/index.html'));
let browser;
before(async () => { browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] }); });
after(async () => { await browser.close(); });

// A small, hand-built world: 10x10 plains, two players, one city each.
async function world(fn, arg) {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(URL);
  await page.evaluate(() => localStorage.clear());
  const out = await page.evaluate(([src, arg]) => {
    state.gridSize = 10;
    state.settings = { ...DEFAULT_SETTINGS };
    state.map = Array.from({ length: 10 }, (_, y) => Array.from({ length: 10 }, (_, x) => ({ x, y, terrain: TERRAIN.PLAINS, owner: null, explored: true, hasGold: false, hasVillage: false, farm: false })));
    state.players = [0, 1].map(id => ({ id, faction: FACTIONS[id === 0 ? 0 : 1], isHuman: id === 0, gold: 10, alive: true, techs: [] }));
    state.units = []; state.cities = []; state.turn = 1; state.gameOver = null;
    const city = (owner, x, y, isCapital = true) => { state.cities.push({ id: 'c' + owner + x + y, name: 'C' + owner, x, y, owner, level: 1, pop: 0, maxPop: 2, isCapital }); claimTerritory(owner, x, y); };
    city(0, 1, 1); city(1, 8, 8);
    return new Function('arg', 'return (' + src + ')(arg)')(arg);
  }, [fn.toString(), arg]);
  await page.close();
  assert.deepEqual(errors, [], 'no page errors');
  return out;
}

test('income is city levels plus capital bonus, never below 2', async () => {
  const r = await world(() => {
    const a = calculateIncome(0);
    state.cities[0].level = 4;
    return [a, calculateIncome(0)];
  });
  assert.deepEqual(r, [2, 5]);
});

test('units cannot walk onto water or other units', async () => {
  const r = await world(() => {
    state.map[4][5].terrain = TERRAIN.WATER;
    spawnUnit(0, 'warrior', 4, 4); spawnUnit(0, 'warrior', 3, 4);
    const tiles = getReachableTiles(getUnitAt(4, 4));
    return { n: tiles.length, water: tiles.some(t => t.x === 5 && t.y === 4), unit: tiles.some(t => t.x === 3 && t.y === 4) };
  });
  assert.deepEqual(r, { n: 6, water: false, unit: false });
});

test('mountains protect defenders', async () => {
  const r = await world(() => {
    const hit = terrain => {
      state.units = [];
      state.map[5][5].terrain = terrain;
      spawnUnit(0, 'warrior', 4, 5); spawnUnit(1, 'warrior', 5, 5);
      attackTile(getUnitAt(4, 5), 5, 5);
      return 10 - getUnitAt(5, 5).hp;
    };
    return [hit(TERRAIN.PLAINS), hit(TERRAIN.MOUNTAIN)];
  });
  assert.ok(r[1] < r[0], `mountain damage ${r[1]} < plains damage ${r[0]}`);
});

test('harvesting costs gold and grows the nearest city', async () => {
  const r = await world(() => {
    const t = state.map[2][2];
    t.terrain = TERRAIN.FOREST;
    const ok = harvestTile(0, t);
    return { ok, gold: state.players[0].gold, pop: state.cities[0].pop, terrain: t.terrain };
  });
  assert.deepEqual(r, { ok: true, gold: 9, pop: 1, terrain: 'plains' });
});

test('a realm without cities is eliminated and the last one standing wins', async () => {
  const r = await world(() => {
    state.cities = state.cities.filter(c => c.owner === 0);
    checkVictory();
    return [state.players[1].alive, state.gameOver];
  });
  assert.deepEqual(r, [false, 'victory']);
});

test('v1 saves migrate to the current version and load', async () => {
  const r = await world(() => {
    saveGame();
    const d = JSON.parse(localStorage.getItem(APP_CONFIG.SAVE_KEY));
    d.v = 1; delete d.settings; d.players.forEach(p => delete p.techs);
    localStorage.setItem(APP_CONFIG.SAVE_KEY, JSON.stringify(d));
    const ok = loadGame();
    return { ok, v: SAVE_VERSION, difficulty: state.settings.difficulty, techs: state.players.map(p => Array.isArray(p.techs)) };
  });
  assert.equal(r.ok, true);
  assert.ok(r.v >= 2);
  assert.equal(r.difficulty, 'normal', 'old games keep the old (normal) AI');
  assert.deepEqual(r.techs, [true, true]);
});

test('damaged saves are rejected, kept aside, and explained', async () => {
  const r = await world(() => {
    localStorage.setItem(APP_CONFIG.SAVE_KEY, '{"v":2,"gridSize":10,"map":[],"players":[]}');
    const data = readSave();
    return { data, kept: localStorage.getItem(APP_CONFIG.SAVE_KEY + '.damaged') !== null, gone: localStorage.getItem(APP_CONFIG.SAVE_KEY) === null, problem: saveProblem };
  });
  assert.equal(r.data, null);
  assert.ok(r.kept && r.gone);
  assert.match(r.problem, /map/);
});

test('saves from a newer app version are not loaded', async () => {
  const r = await world(() => migrateSave({ v: 999 }));
  assert.equal(r, null);
});

// Balance: a player who does nothing at all should last longest on Easy and
// shortest on Hard. Seeded random so the result is the same every run.
async function passiveSurvival(diff, games = 12) {
  const page = await browser.newPage();
  await page.goto(URL);
  const r = await page.evaluate(([diff, games]) => {
    let seed = 12345;
    Math.random = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
    const surv = [];
    for (let g = 0; g < games; g++) {
      selectedMapMode = g % 2 ? 'continental' : 'sw_mountains';
      setupSettings.difficulty = diff;
      initGame();
      while (!state.gameOver && state.turn < 60) endTurn();
      surv.push(state.gameOver === 'defeat' ? state.turn : 60);
    }
    surv.sort((a, b) => a - b);
    return { median: surv[Math.floor(games / 2)], past30: surv.filter(t => t > 30).length };
  }, [diff, games]);
  await page.close();
  return r;
}

test('difficulty: Easy is gentlest, Hard is harshest, and a passive beginner usually survives 30 turns on Easy', async () => {
  const easy = await passiveSurvival('easy');
  const normal = await passiveSurvival('normal');
  const hard = await passiveSurvival('hard');
  assert.ok(easy.median > normal.median && normal.median > hard.median, JSON.stringify({ easy, normal, hard }));
  assert.ok(easy.past30 >= 8, `Easy: ${easy.past30}/12 passive games last past turn 30`);
});

test('new games default to Easy', async () => {
  const page = await browser.newPage();
  await page.goto(URL);
  const d = await page.evaluate(() => { localStorage.clear(); initGame(); return state.settings.difficulty; });
  await page.close();
  assert.equal(d, 'easy');
});
