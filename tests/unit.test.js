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
  await page.evaluate(() => {
    localStorage.clear();
    if (typeof prefs !== 'undefined') { prefs.lang = 'en'; prefs.langChosen = true; if (typeof savePrefs === 'function') savePrefs(); if (typeof applyI18n === 'function') applyI18n(); }
    const lang = document.getElementById('lang-screen'); if (lang) lang.style.display = 'none';
  });
  const out = await page.evaluate(([src, arg]) => {
    if (typeof prefs !== 'undefined') { prefs.lang = 'en'; prefs.langChosen = true; }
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
    state.players[0].techs = ['archery', 'forestry'];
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
async function passiveSurvival(diff, games = 24) {
  const page = await browser.newPage();
  await page.goto(URL);
  const r = await page.evaluate(([diff, games]) => {
    let seed = 12345;
    Math.random = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
    const surv = [];
    for (let g = 0; g < games; g++) {
      selectedMapMode = g % 2 ? 'continental' : 'sw_mountains';
      setupSettings.difficulty = diff;
      setupSettings.mode = 'domination'; // Conquest: this test is about AI pressure, not the Crown Stone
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
  assert.ok(easy.past30 >= 16, `Easy: ${easy.past30}/24 passive games last past turn 30`);
});

test('new games default to Easy', async () => {
  const page = await browser.newPage();
  await page.goto(URL);
  const d = await page.evaluate(() => { localStorage.clear(); prefs.lang = 'en'; prefs.langChosen = true; initGame(); return state.settings.difficulty; });
  await page.close();
  assert.equal(d, 'easy');
});

// ---- Research ----
test('research cost grows with cities and tier; Azure pays 25% less', async () => {
  const r = await world(() => {
    const a = techCost(0, 'riding');
    state.cities.push({ id: 'x', name: 'X', x: 3, y: 3, owner: 0, level: 1, pop: 0, maxPop: 2 });
    state.cities.push({ id: 'y', name: 'Y', x: 5, y: 3, owner: 0, level: 1, pop: 0, maxPop: 2 });
    const b = techCost(0, 'chivalry');
    state.players[0].faction = FACTIONS.find(f => f.id === 'azure');
    return [a, b, techCost(0, 'chivalry')];
  });
  assert.deepEqual(r, [4, 9, 7]);
});

test('a tech needs the one before it, and costs gold', async () => {
  const r = await world(() => {
    const p = state.players[0];
    p.techs = []; p.gold = 50;
    const early = research(0, 'chivalry');
    const ok1 = research(0, 'riding');
    const ok2 = research(0, 'chivalry');
    return { early, ok1, ok2, gold: p.gold, techs: p.techs };
  });
  assert.deepEqual(r, { early: false, ok1: true, ok2: true, gold: 50 - 4 - 5, techs: ['riding', 'chivalry'] });
});

test('units and harvests are locked until researched', async () => {
  const r = await world(() => {
    const p = state.players[0];
    p.techs = [];
    state.map[2][2].terrain = TERRAIN.FOREST;
    const before = [canTrain(0, 'warrior'), canTrain(0, 'archer'), !!harvestOption(state.map[2][2], 0)];
    p.techs = ['archery', 'forestry'];
    return [before, [canTrain(0, 'archer'), !!harvestOption(state.map[2][2], 0)]];
  });
  assert.deepEqual(r, [[true, false, false], [true, true]]);
});

test('every realm starts with one tier-1 tech', async () => {
  const page = await browser.newPage();
  await page.goto(URL);
  const r = await page.evaluate(() => FACTIONS.map(f => { selectedFactionId = f.id; initGame(); return state.players[0].techs.length === 1 && TECHS[state.players[0].techs[0]].tier === 1 && canTrain(0, f.startUnit); }));
  await page.close();
  assert.ok(r.every(Boolean), JSON.stringify(r));
});

// ---- Spartans ----
test('Spartan shield wall: +1 defence per adjacent friend, at most +2', async () => {
  const r = await world(() => {
    spawnUnit(0, 'spartan', 5, 5);
    const s = getUnitAt(5, 5);
    const alone = unitDefence(s);
    spawnUnit(0, 'warrior', 4, 5);
    const one = unitDefence(s);
    spawnUnit(0, 'warrior', 6, 5); spawnUnit(0, 'warrior', 5, 6);
    return [alone, one, unitDefence(s)];
  });
  assert.deepEqual(r, [4, 5, 6]);
});

test('Spartan shield bash pushes the target back, or pins it for +1 damage', async () => {
  const r = await world(() => {
    spawnUnit(0, 'spartan', 4, 5); spawnUnit(1, 'knight', 5, 5);
    attackTile(getUnitAt(4, 5), 5, 5);
    const pushed = state.units.find(u => u.owner === 1);
    const free = { x: pushed.x, y: pushed.y, counter: getUnitAt(4, 5).hp, full: UNIT_TYPES.spartan.maxHp };
    state.units = [];
    spawnUnit(0, 'spartan', 4, 5); spawnUnit(1, 'knight', 5, 5); spawnUnit(1, 'warrior', 6, 5);
    attackTile(getUnitAt(4, 5), 5, 5);
    return { free, pinnedHp: getUnitAt(5, 5).hp };
  });
  assert.deepEqual([r.free.x, r.free.y], [6, 5], 'pushed one tile away');
  assert.equal(r.free.counter, r.free.full, 'a pushed target is out of reach and cannot hit back');
  assert.ok(r.pinnedHp < 15 - 1, 'pinned target took the extra damage');
});

// ---- Dragons ----
test('Dragons fly over water; other units cannot', async () => {
  const r = await world(() => {
    for (let y = 0; y < 10; y++) state.map[y][5].terrain = TERRAIN.WATER;
    spawnUnit(0, 'dragon', 4, 4); spawnUnit(0, 'rider', 4, 7);
    const d = getReachableTiles(getUnitAt(4, 4)), w = getReachableTiles(getUnitAt(4, 7));
    return { dragonOverWater: d.some(t => t.x >= 5), dragonFar: d.some(t => t.x === 7), riderOverWater: w.some(t => t.x >= 5) };
  });
  assert.deepEqual(r, { dragonOverWater: true, dragonFar: true, riderOverWater: false });
});

test('Dragon fire breath splashes enemies next to the target, never friends', async () => {
  const r = await world(() => {
    spawnUnit(0, 'dragon', 3, 5);
    spawnUnit(1, 'warrior', 5, 5); spawnUnit(1, 'warrior', 6, 5); spawnUnit(0, 'warrior', 5, 6); spawnUnit(1, 'warrior', 8, 8);
    attackTile(getUnitAt(3, 5), 5, 5);
    const hp = (x, y) => (getUnitAt(x, y) || { hp: 0 }).hp;
    return { target: hp(5, 5), splash: hp(6, 5), friend: hp(5, 6), far: hp(8, 8), dragon: getUnitAt(3, 5).hp, full: UNIT_TYPES.dragon.maxHp };
  });
  assert.ok(r.target < 10 && r.splash < 10, JSON.stringify(r));
  assert.equal(r.friend, 10);
  assert.equal(r.far, 10);
  assert.equal(r.dragon, r.full, 'melee targets at range 2 cannot hit back');
});

test('one Dragon per realm: the AI never trains a second', async () => {
  const r = await world(() => {
    state.players[1].techs = Object.keys(TECHS);
    state.players[1].gold = 100;
    state.cities[1].level = 4; // a dragon roost
    const first = aiPickUnit(1, state.cities[1]);
    spawnUnit(1, 'dragon', 7, 7);
    const picks = Array.from({ length: 50 }, () => aiPickUnit(1, state.cities[1]));
    return { first, second: picks.includes('dragon') };
  });
  assert.deepEqual(r, { first: 'dragon', second: false });
});

test('balance: elite units win their matchups but are not invincible', async () => {
  const r = await world(() => {
    const duel = (a, d, rounds, gap = 1) => {
      state.units = [];
      spawnUnit(0, a, 4, 5); spawnUnit(1, d, 4 + gap, 5);
      const A = getUnitAt(4, 5), D = state.units.find(u => u.owner === 1);
      for (let i = 0; i < rounds && state.units.includes(A) && state.units.includes(D); i++) {
        A.attacked = A.moved = false;
        if (chebyshev(A.x, A.y, D.x, D.y) <= A.range) attackTile(A, D.x, D.y);
        else { D.attacked = D.moved = false; attackTile(D, A.x, A.y); }
      }
      return { aHp: state.units.includes(A) ? A.hp : 0, dHp: state.units.includes(D) ? D.hp : 0 };
    };
    return {
      warriorVsSpartan: duel('warrior', 'spartan', 3),
      dragonVsKnight: duel('dragon', 'knight', 3, 2),
      knightVsDragon: duel('knight', 'dragon', 2)
    };
  });
  // Warriors barely scratch a Spartan and get hurt by its counter
  assert.ok(r.warriorVsSpartan.dHp >= 8, JSON.stringify(r));
  // A Dragon kills a Knight in three breaths without taking damage (range 2)
  assert.equal(r.dragonVsKnight.dHp, 0, JSON.stringify(r));
  // But it is not invincible: units that reach it do real damage
  assert.ok(r.knightVsDragon.dHp < 20, JSON.stringify(r));
});

test('the AI researches up the tree and fields Spartans and Dragons (Hard, seeded)', async () => {
  const page = await browser.newPage();
  await page.goto(URL);
  const r = await page.evaluate(() => {
    let seed = 777;
    Math.random = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
    const seen = { spartan: 0, dragon: 0, techs: 0 };
    for (let g = 0; g < 8; g++) {
      selectedMapMode = 'sw_mountains'; setupSettings.difficulty = 'hard'; initGame();
      while (!state.gameOver && state.turn < 60) {
        endTurn();
        state.units.forEach(u => { if (u.owner && (u.type === 'spartan' || u.type === 'dragon')) seen[u.type]++; });
      }
      seen.techs = Math.max(seen.techs, ...state.players.slice(1).map(p => p.techs.length));
    }
    return seen;
  });
  await page.close();
  assert.ok(r.spartan > 0 && r.dragon > 0 && r.techs >= 6, JSON.stringify(r));
});

// ---- City rewards ----
test('a city level-up offers two rewards; the player picks, the AI picks at once', async () => {
  const r = await world(() => {
    const mine = state.cities[0], theirs = state.cities[1];
    addCityPop(mine, 2); addCityPop(theirs, 2);
    const offered = rewardsFor(mine.pendingRewards[0]).map(x => x.id);
    const incomeBefore = calculateIncome(0);
    const ok = chooseCityReward(mine, 'workshop');
    const again = chooseCityReward(mine, 'workshop');
    return { level: mine.level, offered, ok, again, gained: calculateIncome(0) - incomeBefore, aiPending: (theirs.pendingRewards || []).length, aiBonus: theirs.bonus };
  });
  assert.deepEqual(r, { level: 2, offered: ['workshop', 'watchtower'], ok: true, again: false, gained: 1, aiPending: 0, aiBonus: 1 });
});

test('Walls make defenders in that city tougher', async () => {
  const r = await world(() => {
    const hit = walls => {
      state.units = [];
      state.cities[1].walls = walls;
      spawnUnit(0, 'warrior', 7, 8); spawnUnit(1, 'warrior', 8, 8);
      attackTile(getUnitAt(7, 8), 8, 8);
      return 10 - getUnitAt(8, 8).hp;
    };
    state.players[1].faction = FACTIONS.find(f => f.id === 'rohan');
    return [hit(false), hit(true)];
  });
  assert.ok(r[1] < r[0], JSON.stringify(r));
});

// ---- Chronicle mode ----
test('Chronicle ends after 30 turns and the highest score wins', async () => {
  const r = await world(() => {
    state.settings.mode = 'chronicle';
    state.turn = 30;
    state.cities[0].level = 5;
    endTurn();
    return { over: state.gameOver, turn: state.turn, score: playerFinalScore() };
  });
  assert.equal(r.over, 'victory');
  assert.equal(r.turn, 30);
  assert.ok(r.score > 0);
});

test('Conquest has no turn limit', async () => {
  const r = await world(() => { state.turn = 30; endTurn(); return state.gameOver; });
  assert.equal(r, null);
});

test('a unit that destroys 3 enemies becomes a Veteran: +5 max HP, fully healed; it survives a save', async () => {
  const r = await world(() => {
    spawnUnit(0, 'knight', 4, 4);
    const k = getUnitAt(4, 4);
    k.atk = 50; // one hit kills, so this tests the rule, not the dice
    const kills = [];
    for (let i = 0; i < 3; i++) {
      spawnUnit(1, 'warrior', k.x + 1, k.y);
      k.attacked = false; k.moved = false; k.hp = 5;
      attackTile(k, k.x + 1, k.y);
      kills.push(k.kills);
    }
    saveGame();
    const loaded = readSave().units.find(u => u.id === k.id);
    return { kills, veteran: k.veteran, maxHp: k.maxHp - UNIT_TYPES.knight.maxHp, hp: k.hp === k.maxHp, saved: [loaded.veteran, loaded.maxHp === k.maxHp] };
  });
  assert.deepEqual(r.kills, [1, 2, 3]);
  assert.equal(r.veteran, true);
  assert.equal(r.maxHp, 5);
  assert.equal(r.hp, true);
  assert.deepEqual(r.saved, [true, true]);
});

test('ancient ruins give one find to the first unit that steps on them, then are gone', async () => {
  const r = await world(() => {
    const finds = {};
    for (let i = 0; i < 60; i++) {
      state.units = []; state.players[0].gold = 0; state.players[0].techs = [];
      state.map.forEach(row => row.forEach(t => { t.explored = false; }));
      state.map[4][5].ruins = true;
      spawnUnit(0, 'warrior', 4, 4);
      const w = getUnitAt(4, 4);
      moveUnit(w, 5, 4);
      const kind = (state.players[0].gold === 10 ? 'gold'
        : state.players[0].techs.length === 1 ? 'tech'
          : state.units.length === 2 ? 'recruit'
            : state.map[0][0].explored ? 'maps' : 'none');
      finds[kind] = (finds[kind] || 0) + 1;
      if (state.map[4][5].ruins) return { error: 'ruins still there' };
    }
    // A second visit finds nothing
    const gold = state.players[0].gold, units = state.units.length;
    const w = state.units[0]; w.moved = false;
    moveUnit(w, 4, 4); w.moved = false; moveUnit(w, 5, 4);
    return { finds, again: state.players[0].gold === gold && state.units.length === units };
  });
  assert.equal(r.error, undefined);
  assert.deepEqual(Object.keys(r.finds).sort(), ['gold', 'maps', 'recruit', 'tech']);
  assert.equal(r.again, true);
});

test('new maps have a few ruins away from cities, and AI units go for them', async () => {
  const r = await world(() => {
    initGame();
    const ruins = state.map.flat().filter(t => t.ruins);
    const nearCity = ruins.some(t => state.cities.some(c => chebyshev(c.x, c.y, t.x, t.y) < 3));
    // An AI warrior next to ruins with nothing else around steps onto them
    state.gridSize = 10;
    state.map = Array.from({ length: 10 }, (_, y) => Array.from({ length: 10 }, (_, x) => ({ x, y, terrain: TERRAIN.PLAINS, owner: null, explored: true })));
    state.cities = [{ id: 'a', name: 'A', x: 0, y: 0, owner: 0, level: 1, pop: 0, maxPop: 2, isCapital: true }, { id: 'b', name: 'B', x: 9, y: 9, owner: 1, level: 1, pop: 0, maxPop: 2, isCapital: true }];
    state.units = []; state.map[5][6].ruins = true;
    state.players.forEach(p => { p.provoked = true; });
    spawnUnit(1, 'warrior', 5, 5);
    runAITurn(1);
    return { count: ruins.length, nearCity, explored: !state.map[5][6].ruins };
  });
  assert.ok(r.count >= 1 && r.count <= 6, `ruins on the map: ${r.count}`);
  assert.equal(r.nearCity, false);
  assert.equal(r.explored, true);
});

test('AI focus fire: Normal takes the sure kill and never makes a suicidal attack; Easy does not plan', async () => {
  const r = await world(() => {
    state.settings.difficulty = 'normal';
    spawnUnit(1, 'archer', 5, 5);
    const archer = getUnitAt(5, 5);
    spawnUnit(0, 'warrior', 6, 6); spawnUnit(0, 'knight', 4, 4);
    const w = getUnitAt(6, 6), k = getUnitAt(4, 4);
    w.hp = 10; k.hp = 2;                       // the knight is almost dead
    aiAttack(archer);
    const killedKnight = !state.units.includes(k);
    // A nearly dead warrior next to a full-health Spartan holds back
    state.units = [];
    spawnUnit(1, 'warrior', 2, 2); spawnUnit(0, 'spartan', 3, 2);
    const weak = getUnitAt(2, 2); weak.hp = 1;
    const attacked = aiAttack(weak);
    state.settings.difficulty = 'easy'; state.players[1].provoked = true;
    const easyAttacks = aiAttack(weak);
    return { killedKnight, wHp: w.hp, attacked, easyAttacks };
  });
  assert.equal(r.killedKnight, true);
  assert.equal(r.wHp, 10);
  assert.equal(r.attacked, false);
  assert.equal(r.easyAttacks, true, 'Easy still attacks greedily');
});

test('AI defends an empty threatened city and Hard retreats a badly hurt unit to heal', async () => {
  const r = await world(() => {
    state.settings.difficulty = 'hard';
    state.players.forEach(p => { p.provoked = true; });
    // Enemy (player) rider 2 tiles from the AI city at (8,8): it could ride in next turn
    spawnUnit(0, 'rider', 6, 6); spawnUnit(1, 'warrior', 9, 6);
    const guard = getUnitAt(9, 6);
    const d0 = chebyshev(guard.x, guard.y, 8, 8);
    const acted = aiDefend(guard, new Set());
    const defended = acted && chebyshev(guard.x, guard.y, 8, 8) < d0;
    // Hurt AI unit outside its land with an enemy next to it pulls back
    state.units = [];
    spawnUnit(0, 'warrior', 4, 4); spawnUnit(1, 'rider', 5, 4);
    const hurt = getUnitAt(5, 4); hurt.hp = 2;
    const before = chebyshev(hurt.x, hurt.y, 8, 8);
    aiRetreat(hurt);
    return { defended, closerHome: chebyshev(hurt.x, hurt.y, 8, 8) < before, moved: hurt.moved };
  });
  assert.equal(r.defended, true);
  assert.equal(r.moved, true);
  assert.equal(r.closerHome, true);
});

test('Hard plans research: walls when its city is threatened, Mining when it owns gold', async () => {
  const r = await world(() => {
    state.settings.difficulty = 'hard';
    state.players[1].techs = ['farming'];
    state.players[1].gold = 50;
    spawnUnit(0, 'warrior', 7, 7);
    const underThreat = aiPlanResearch(1);
    state.units = [];
    state.players[1].techs = [];
    state.map[8][7].hasGold = true; state.map[8][7].terrain = TERRAIN.MOUNTAIN; state.map[7][8].hasGold = true; state.map[7][8].terrain = TERRAIN.MOUNTAIN;
    const withGold = aiPlanResearch(1);
    return { underThreat, withGold };
  });
  assert.equal(r.underThreat, 'masonry');
  assert.equal(r.withGold, 'mining');
});

test('AI-vs-AI: smart tactics trade units better than classic ones with the same economy (seeded, 40 games)', async () => {
  const r = await world(() => {
    DIFFICULTY.classic = { ...DIFFICULTY.normal, defend: false, focus: false, retreat: false, plan: false, gather: false, escort: false };
    DIFFICULTY.smart = { ...DIFFICULTY.normal, defend: true, focus: true, retreat: true, plan: true, gather: true, escort: true };
    window.requestRender = () => {}; window.saveGame = () => {};
    const score = { smart: 0, classic: 0 }, kills = { smart: 0, classic: 0 }, lost = { smart: 0, classic: 0 };
    const ck = creditKill, su = spawnUnit;
    for (let g = 0; g < 40; g++) {
      let seed = 1000 + g * 7919;
      Math.random = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
      selectedMapMode = g % 2 ? 'continental' : 'sw_mountains';
      selectedFactionId = FACTIONS[g % FACTIONS.length].id;
      Object.assign(setupSettings, { difficulty: 'normal', mode: 'domination', opponents: 3, size: 'm', humans: 1 });
      initGame(); state.simulation = true;
      const lvl = pid => ((pid + g) % 2 ? 'classic' : 'smart');
      state.players.forEach(p => { p.ai = lvl(p.id); p.provoked = true; });
      window.creditKill = u => { if (u) kills[lvl(u.owner)]++; ck(u); };
      window.spawnUnit = (o, ...rest) => { lost[lvl(o)]++; su(o, ...rest); };
      state.units.forEach(u => { lost[lvl(u.owner)]++; });
      for (let t = 0; t < 60 && state.players.filter(p => p.alive).length > 1; t++) {
        state.players.forEach(p => { if (p.alive) runAITurn(p.id); });
        eliminateRealms(); finishRound();
      }
      const alive = state.players.filter(p => p.alive);
      const winner = alive.reduce((a, b) => (realmScore(b.id) > realmScore(a.id) ? b : a));
      score[lvl(winner.id)]++;
      state.units.forEach(u => { lost[lvl(u.owner)]--; }); // lost = trained or given - still alive
    }
    window.creditKill = ck; window.spawnUnit = su;
    return { score, kills, lost };
  });
  const kl = l => r.kills[l] / Math.max(1, r.lost[l]);
  assert.ok(kl('smart') > kl('classic'), `kills per loss: smart ${kl('smart').toFixed(2)} vs classic ${kl('classic').toFixed(2)} (wins ${r.score.smart}-${r.score.classic})`);
});

test('setup: 1 to 5 rivals and Small/Medium/Large boards; Medium keeps the concept sizes', async () => {
  const r = await world(() => {
    const out = [];
    for (const [map, size, opponents] of [['sw_mountains', 'm', 3], ['continental', 'm', 3], ['sw_mountains', 's', 1], ['continental', 'l', 5], ['continental', 's', 5]]) {
      selectedMapMode = map; Object.assign(setupSettings, { size, opponents });
      initGame();
      const caps = state.cities.filter(c => c.isCapital);
      const onLand = caps.every(c => state.map[c.y][c.x].terrain !== TERRAIN.WATER);
      const apart = caps.every(a => caps.every(b => a === b || a.x !== b.x || a.y !== b.y));
      out.push([state.gridSize, state.players.length, onLand && apart]);
    }
    return out;
  });
  assert.deepEqual(r, [[30, 4, true], [24, 4, true], [22, 2, true], [32, 6, true], [18, 6, true]]);
});

test('pass-and-play: turns go human -> human -> AI, each human keeps their own fog, saves keep the handoff', async () => {
  const r = await world(() => {
    state.players.push({ id: 2, faction: FACTIONS[2], isHuman: false, gold: 10, alive: true, techs: [] });
    state.players[1].isHuman = true;
    state.cities.push({ id: 'c2', name: 'C2', x: 1, y: 8, owner: 2, level: 1, pop: 0, maxPop: 2, isCapital: true });
    state.map.forEach(row => row.forEach(t => { t.explored = false; }));
    spawnUnit(0, 'warrior', 1, 1); spawnUnit(1, 'warrior', 8, 8);
    revealFog(0);
    const out = { start: [me(), state.map[1][1].explored, state.map[8][8].explored] };
    endTurn();
    out.afterP0 = [me(), state.handoff, state.turn, state.map[8][8].explored, state.map[1][1].explored];
    saveGame();
    const saved = readSave();
    out.saved = [saved.current, saved.handoff];
    document.getElementById('btn-handoff-ready').click();
    out.ready = [state.handoff, document.getElementById('handoff-screen').style.display];
    endTurn(); // player 1 ends -> AI (2) plays -> new round -> back to player 0
    out.afterP1 = [me(), state.handoff, state.turn, state.map[1][1].explored, state.map[8][8].explored];
    return out;
  });
  assert.deepEqual(r.start, [0, true, false]);
  assert.deepEqual(r.afterP0, [1, true, 1, true, false], 'player 1 sees their own land, not player 0');
  assert.deepEqual(r.saved, [1, true]);
  assert.deepEqual(r.ready, [false, 'none']);
  assert.deepEqual(r.afterP1, [0, true, 2, true, false], 'back to player 0 with their fog, next round');
});

test('pass-and-play: a human who loses all cities is out, the last human standing wins', async () => {
  const r = await world(() => {
    state.players[1].isHuman = true;
    spawnUnit(0, 'warrior', 7, 7);
    const u = getUnitAt(7, 7);
    captureCity(u, state.cities[1]);
    return { over: state.gameOver, winner: state.winner };
  });
  assert.deepEqual(r, { over: 'victory', winner: 0 });
});

test('Catapult: needs Siegecraft, shoots 3 tiles when a friend spots the target, +50% against units holding a city', async () => {
  const r = await world(() => {
    const locked = canTrain(0, 'catapult');
    state.players[0].techs = ['farming', 'masonry'];
    const st = techState(0, 'siegecraft');
    state.players[0].techs.push('siegecraft');
    spawnUnit(0, 'catapult', 5, 8); spawnUnit(1, 'warrior', 8, 8); spawnUnit(1, 'warrior', 5, 5);
    const cat = getUnitAt(5, 8);
    const inCity = attackDamage(cat, getUnitAt(8, 8)), inField = attackDamage(cat, getUnitAt(5, 5));
    const unspotted = getAttackTargets(cat).length; // sight 2 < range 3: it needs a spotter
    spawnUnit(0, 'warrior', 7, 6);
    const targets = getAttackTargets(cat).length;
    return { locked, st, inCity, inField, targets, unspotted };
  });
  assert.equal(r.locked, false);
  assert.equal(r.st, 'available');
  assert.equal(r.unspotted, 0, 'targets 3 tiles away are out of sight without a spotter');
  assert.equal(r.targets, 2, 'with a spotter, both warriors 3 tiles away can be shot');
  assert.ok(r.inCity > r.inField, `city ${r.inCity} vs field ${r.inField}`);
});

test('unit cap: each city supports level + 1 units; training stops at the cap, for the AI too', async () => {
  const r = await world(() => {
    const cap = unitCap(0); // one level-1 city -> 2
    spawnUnit(0, 'warrior', 3, 3); spawnUnit(0, 'warrior', 3, 4);
    state.players[0].gold = 50;
    selectTile(1, 1);
    const trainButtons = [...document.querySelectorAll('#sel-actions .act-btn')].filter(b => !b.classList.contains('locked'));
    const allDisabled = trainButtons.every(b => b.disabled);
    const hint = document.getElementById('sel-desc').textContent;
    state.players[1].gold = 99;
    for (let i = 0; i < 6; i++) { runAITurn(1); state.units.forEach(u => { u.moved = false; u.attacked = false; }); }
    const aiUnits = state.units.filter(u => u.owner === 1).length;
    return { cap, allDisabled, hint: /Army 2\/2/.test(hint), aiUnits, aiCap: unitCap(1) };
  });
  assert.equal(r.cap, 2);
  assert.equal(r.allDisabled, true);
  assert.equal(r.hint, true);
  assert.ok(r.aiUnits <= r.aiCap, `AI fielded ${r.aiUnits} of ${r.aiCap}`);
});

test('units and cities list: directions match the drawn map, moves and attacks are listed with a battle preview', async () => {
  const r = await world(() => {
    const d = [describeDirection({ x: 4, y: 4 }, { x: 4, y: 3 }), describeDirection({ x: 4, y: 4 }, { x: 5, y: 5 }), describeDirection({ x: 4, y: 4 }, { x: 6, y: 2 })];
    spawnUnit(0, 'warrior', 5, 5); spawnUnit(1, 'warrior', 6, 5);
    selectTile(5, 5);
    openRealmList();
    const items = [...document.querySelectorAll('#realm-list-body .list-item')].map(b => b.textContent);
    // Choose the attack from the list
    document.querySelector('#realm-list-body [data-action="go:6,5"]').click();
    return { d, attack: items.find(t => t.startsWith('Attack')), moves: items.filter(t => t.startsWith('Move')).length, hit: getUnitAt(6, 5) ? getUnitAt(6, 5).hp < 10 : true };
  });
  assert.deepEqual(r.d, ['1 tile up right', '1 tile down', '2 tiles right']);
  assert.match(r.attack, /Attack .* Warrior, 1 tile down right.*You deal \d+/);
  assert.ok(r.moves >= 6);
  assert.equal(r.hit, true);
});

test('sound: no audio before the first tap, and sfx never throws', async () => {
  const r = await world(() => {
    const before = audio;
    ['move', 'attack', 'siege', 'levelup', 'nope'].forEach(n => sfx(n));
    return { before };
  });
  assert.equal(r.before, null);
});

test('release hygiene: the offline cache lists every script the page loads, and versions agree', () => {
  const fsx = require('fs'), px = require('path');
  const root = px.join(__dirname, '..');
  const html = fsx.readFileSync(px.join(root, 'web/index.html'), 'utf8');
  const sw = fsx.readFileSync(px.join(root, 'web/sw.js'), 'utf8');
  const scripts = [...html.matchAll(/<script src="(js\/[^"]+)"/g)].map(m => m[1]);
  const missing = scripts.filter(s => !sw.includes(`'${s}'`));
  assert.deepEqual(missing, [], 'add these to SHELL in web/sw.js');
  const version = require(px.join(root, 'package.json')).version;
  assert.ok(sw.includes(`'polyrealm-${version}'`), 'bump CACHE in web/sw.js');
  assert.ok(fsx.readFileSync(px.join(root, 'web/js/config.js'), 'utf8').includes(`VERSION: '${version}'`), 'bump APP_CONFIG.VERSION');
  assert.ok(fsx.readFileSync(px.join(root, 'CHANGELOG.md'), 'utf8').includes(`## ${version}`) || fsx.readFileSync(px.join(root, 'CHANGELOG.md'), 'utf8').includes(`[${version}]`), 'add a CHANGELOG entry');
});

test('release hygiene: e2e tests write screenshots through tests/shots.js, never into committed folders', () => {
  const fsx = require('fs'), px = require('path');
  const e2e = require(px.join(__dirname, '../package.json')).scripts['test:e2e'].match(/tests\/[a-z-]+\.js/g);
  const offenders = e2e.filter(f => /['"`][^'"`]*screenshots\//.test(fsx.readFileSync(px.join(__dirname, '..', f), 'utf8')));
  assert.deepEqual(offenders, [], 'use shotsDir() from tests/shots.js');
});

test('live fog: enemies out of sight are not drawn, not selectable and not listed; a spotter reveals them', async () => {
  const r = await world(() => {
    spawnUnit(0, 'archer', 1, 2); spawnUnit(1, 'warrior', 5, 6);
    const drawn = () => { let n = 0; const real = drawUnit; window.drawUnit = (...a) => { if (a[2].owner === 1) n++; }; drawFrame(); window.drawUnit = real; return n; };
    selectTile(5, 6);
    const hidden = { see: canSee(0, 5, 6), selected: !!state.selectedUnit, drawn: drawn(), explored: state.map[6][5].explored };
    spawnUnit(0, 'rider', 4, 4); // within 2 tiles: now in sight
    selectTile(5, 6);
    const shown = { see: canSee(0, 5, 6), selected: state.selectedUnit && state.selectedUnit.owner, drawn: drawn() };
    return { hidden, shown };
  });
  assert.deepEqual(r.hidden, { see: false, selected: false, drawn: 0, explored: true });
  assert.deepEqual(r.shown, { see: true, selected: 1, drawn: 1 });
});

test('live fog: the AI only reacts to enemies it can see, remembers what it has seen, and keeps that memory in saves', async () => {
  const r = await world(() => {
    spawnUnit(0, 'warrior', 4, 8); // 4 tiles from the AI city: out of its sight
    const blind = enemiesOf(1).length;
    spawnUnit(1, 'warrior', 6, 8);
    const spotted = enemiesOf(1).length;
    state.units = state.units.filter(u => !(u.owner === 1));
    state.aiSeen = {};
    runAITurn(1);
    const knowsHome = aiKnows(1, 8, 8), knowsFar = aiKnows(1, 0, 0);
    saveGame();
    const before = Array.from(aiSeenMap(1)).join('');
    loadGame();
    const after = Array.from(aiSeenMap(1)).join('');
    return { blind, spotted, knowsHome, knowsFar, kept: before === after && before.includes('1') };
  });
  assert.equal(r.blind, 0, 'a unit 4 tiles away is hidden from the AI');
  assert.equal(r.spotted, 1, 'an AI unit 2 tiles away sees it');
  assert.equal(r.knowsHome, true);
  assert.equal(r.knowsFar, false, 'the AI does not know the far corner it never saw');
  assert.equal(r.kept, true, 'AI memory survives save and load');
});

test('live fog: battle effects and sounds far from your sight do not play (no leaks through the fog)', async () => {
  const r = await world(() => {
    const n0 = anims.length;
    animateAttack({ id: 'x', x: 8, y: 5 }, 8, 6, 3);
    animateLevelUp(state.cities[1]);
    const hidden = anims.length - n0;
    animateAttack({ id: 'y', x: 2, y: 2 }, 2, 3, 3);
    return { hidden, shown: anims.length - n0 };
  });
  assert.equal(r.hidden, 0);
  assert.ok(r.shown > 0);
});

test('naval: a harbour needs Seafaring; units board boats there, sail, and step ashore with their own stats', async () => {
  const r = await world(() => {
    for (let y = 0; y < 10; y++) for (const x of [3, 4, 5]) state.map[y][x].terrain = TERRAIN.WATER;
    claimTerritory(0, 2, 2); // own water at x = 3
    const port = state.map[2][3];
    const before = harvestOption(port, 0);
    state.players[0].techs.push('archery', 'forestry', 'seafaring');
    state.players[0].gold = 20;
    const built = harvestTile(0, port) && port.harbour;
    spawnUnit(0, 'knight', 2, 2);
    const k = getUnitAt(2, 2);
    const landMoves = getReachableTiles(k).filter(t => isWater(t.x, t.y)).map(t => `${t.x},${t.y}`);
    moveUnit(k, 3, 2);
    const boat = { afloat: !!k.land, atk: k.atk, move: k.move, name: k.name };
    k.moved = false;
    const sail = getReachableTiles(k);
    const ashore = sail.filter(t => !isWater(t.x, t.y)).map(t => t.x);
    moveUnit(k, 4, 4); k.moved = false;
    moveUnit(k, 6, 5);
    return { before: !!before, built, landMoves, boat, sailFar: sail.some(t => t.x === 5), ashore: [...new Set(ashore)], landed: { afloat: !!k.land, atk: k.atk, move: k.move, name: k.name, done: k.moved && k.attacked } };
  });
  assert.equal(r.before, false, 'no harbour without Seafaring');
  assert.equal(r.built, true);
  assert.deepEqual(r.landMoves, ['3,2'], 'a land unit can only step onto its own harbour, nowhere else on the water');
  assert.deepEqual(r.boat, { afloat: true, atk: 1, move: 3, name: 'Knight (boat)' });
  assert.equal(r.sailFar, true);
  assert.deepEqual(r.ashore, [2, 6], 'from the harbour the boat can land on the near shore or sail 3 tiles to the far one');
  assert.deepEqual(r.landed, { afloat: false, atk: 4, move: 2, name: 'Knight', done: true });
});

test('naval: warships launch at a harbour, stay on water and shoot the coast; land units cannot advance onto water', async () => {
  const r = await world(() => {
    for (let y = 0; y < 10; y++) for (const x of [3, 4, 5]) state.map[y][x].terrain = TERRAIN.WATER;
    claimTerritory(0, 2, 2);
    state.map[2][3].harbour = true;
    state.players[0].techs.push('archery', 'forestry', 'seafaring');
    state.players[0].gold = 20;
    state.cities[0].x = 2; state.cities[0].y = 2;
    selectTile(2, 2);
    const btn = [...document.querySelectorAll('#sel-actions .act-btn')].find(b => b.textContent.includes('Warship'));
    btn.click();
    const ship = state.units.find(u => u.type === 'warship');
    const onLand = getReachableTiles(ship).filter(t => !isWater(t.x, t.y)).length;
    spawnUnit(1, 'warrior', 6, 3); // on the far coast
    ship.x = 4; ship.y = 3; // 2 tiles away
    const coast = getAttackTargets(ship).length;
    attackTile(ship, 6, 3);
    return { at: [ship.x, ship.y], launched: !!ship, onLand, coast, shipStillAfloat: isWater(ship.x, ship.y) };
  });
  assert.equal(r.launched, true);
  assert.equal(r.onLand, 0, 'warships never move onto land');
  assert.equal(r.coast, 1, 'range 2 reaches a unit on the coast');
  assert.equal(r.shipStillAfloat, true);
});

test('naval AI: with its target across the sea it builds a harbour, boards a boat and lands on the far shore', async () => {
  const r = await world(() => {
    window.saveGame = () => {};
    for (let y = 0; y < 10; y++) for (const x of [4, 5, 6]) state.map[y][x].terrain = TERRAIN.WATER;
    state.cities[1].x = 7; state.cities[1].y = 5;
    state.map.forEach(row => row.forEach(t => { if (t.owner === 1) t.owner = null; }));
    claimTerritory(1, 7, 5);
    const p = state.players[1];
    Object.assign(p, { ai: 'normal', provoked: true, gold: 30, techs: ['archery', 'forestry', 'seafaring'] });
    aiSeenMap(1).fill(1); // it knows where the player's city is
    spawnUnit(1, 'warrior', 8, 5);
    let harbour = false, boarded = false, landed = false;
    for (let t = 0; t < 12 && !landed; t++) {
      runAITurn(1);
      harbour = harbour || state.map.some(row => row.some(x => x.harbour && x.owner === 1));
      boarded = boarded || state.units.some(u => u.owner === 1 && u.land);
      landed = state.units.some(u => u.owner === 1 && !u.land && u.type !== 'warship' && landmass(u.x, u.y) === landmass(1, 1));
      finishRound();
      p.gold = Math.max(p.gold, 10);
    }
    return { harbour, boarded, landed };
  });
  assert.deepEqual(r, { harbour: true, boarded: true, landed: true });
});

test('AI gathers: a lone unit near a city held by 2 visible defenders waits one turn, then goes; with friends or vs 1 defender it goes at once', async () => {
  const r = await world(() => {
    state.settings.difficulty = 'normal';
    const target = state.cities.find(c => c.owner === 0); // (1,1)
    spawnUnit(0, 'warrior', 2, 1); spawnUnit(0, 'warrior', 2, 2);
    spawnUnit(1, 'warrior', 4, 1);
    const u = getUnitAt(4, 1);
    const first = aiHoldForGroup(u, target), second = aiHoldForGroup(u, target);
    u.waited = 0;
    spawnUnit(1, 'warrior', 4, 2); spawnUnit(1, 'warrior', 5, 1);
    const withFriends = aiHoldForGroup(u, target);
    state.units = state.units.filter(x => x.owner === 0 ? !(x.x === 2 && x.y === 2) : x === u);
    u.waited = 0;
    const oneDefender = aiHoldForGroup(u, target);
    return { first, second, withFriends, oneDefender, flags: [DIFFICULTY.easy.gather, DIFFICULTY.normal.gather, DIFFICULTY.hard.gather] };
  });
  assert.equal(r.first, true, 'waits for friends');
  assert.equal(r.second, false, 'but only one turn');
  assert.equal(r.withFriends, false);
  assert.equal(r.oneDefender, false, 'lightly held cities are rushed');
  assert.deepEqual(r.flags, [false, true, true]);
});

test('AI escorts catapults: a catapult moves next to a guard and never walks ahead alone', async () => {
  const r = await world(() => {
    state.settings.difficulty = 'normal';
    const target = state.cities.find(c => c.owner === 0);
    spawnUnit(1, 'catapult', 8, 4); spawnUnit(1, 'warrior', 6, 4);
    const cat = getUnitAt(8, 4), guard = getUnitAt(6, 4);
    aiEscortedStep(cat, target);
    const nextToGuard = chebyshev(cat.x, cat.y, guard.x, guard.y) === 1;
    // Guard far away: the catapult heads to the guard, not to the enemy
    state.units = []; spawnUnit(1, 'catapult', 8, 4); spawnUnit(1, 'warrior', 3, 9);
    const cat2 = getUnitAt(8, 4), far = getUnitAt(3, 9);
    const before = chebyshev(cat2.x, cat2.y, far.x, far.y);
    aiEscortedStep(cat2, target);
    return { nextToGuard, closerToGuard: chebyshev(cat2.x, cat2.y, far.x, far.y) < before };
  });
  assert.equal(r.nextToGuard, true);
  assert.equal(r.closerToGuard, true);
});

test('tips: each shows once, one at a time, never during the tutorial or a handoff, and can be turned off', async () => {
  const r = await world(() => {
    const shown = () => (document.getElementById('tip-card').hidden ? null : document.getElementById('tip-title').textContent);
    tutorialStep = 0; state.turn = 2;
    renderSelectionPanel();
    const duringTutorial = shown();
    tutorialStep = -1;
    renderSelectionPanel();
    const fog = shown();
    spawnUnit(0, 'catapult', 2, 2);
    renderSelectionPanel();
    const stillFog = shown();                      // one at a time
    document.getElementById('btn-tip-ok').click();  // the next waiting tip follows
    const catapult = shown();
    document.getElementById('btn-tip-ok').click();
    renderSelectionPanel();
    const none = shown();
    state.handoff = true; spawnUnit(1, 'warrior', 3, 3);
    renderSelectionPanel();
    const duringHandoff = shown();
    state.handoff = false;
    renderSelectionPanel();
    const enemy = shown();
    document.getElementById('btn-tip-off').click();
    state.mapMode = 'archipelago';
    renderSelectionPanel();
    return { duringTutorial, fog, stillFog, catapult, none, duringHandoff, enemy, off: shown(), saved: JSON.parse(localStorage.getItem(PREFS_KEY)) };
  });
  assert.equal(r.duringTutorial, null);
  assert.equal(r.fog, 'Fog of war');
  assert.equal(r.stillFog, 'Fog of war');
  assert.equal(r.catapult, 'Catapults');
  assert.equal(r.none, null, 'a tip never shows twice');
  assert.equal(r.duringHandoff, null);
  assert.equal(r.enemy, 'Enemy in sight');
  assert.equal(r.off, null);
  assert.deepEqual(r.saved.tipsSeen, ['fog', 'catapult', 'enemy']);
  assert.equal(r.saved.tips, false);
});

test('naval AI: a boat follows the sea route around a headland, never lands back home, and keeps clear of a dragon', async () => {
  const r = await world(() => {
    // Sea everywhere; home island on the left with a long peninsula (row 5), target island bottom right
    for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) { const t = state.map[y][x]; t.terrain = TERRAIN.WATER; t.owner = null; }
    const land = (x, y) => { state.map[y][x].terrain = TERRAIN.PLAINS; };
    for (let y = 0; y < 10; y++) { land(0, y); land(1, y); }
    for (let x = 2; x <= 6; x++) land(x, 5);
    for (let y = 7; y < 10; y++) for (let x = 7; x < 10; x++) land(x, y);
    state.cities = [{ id: 'c1', name: 'Far', x: 8, y: 8, owner: 1, level: 1, pop: 0, maxPop: 2, isCapital: true }];
    state.settings.difficulty = 'normal';
    const home = landmass(0, 0);
    spawnUnit(0, 'warrior', 3, 4); const u = getUnitAt(3, 4); embark(u);
    const path = [];
    for (let i = 0; i < 6 && u.land; i++) { u.moved = false; u.attacked = false; aiNavalStep(u, state.cities[0]); path.push([u.x, u.y]); }
    const landedHome = path.some(([x, y]) => !isWater(x, y) && landmass(x, y) === home);
    const arrived = !isWater(u.x, u.y) && landmass(u.x, u.y) === landmass(8, 8);
    // A dragon guards the straight line: the boat takes a tile out of its reach when one makes progress
    state.units = [];
    spawnUnit(0, 'warrior', 5, 2); const b = getUnitAt(5, 2); embark(b);
    spawnUnit(1, 'dragon', 8, 1);
    const threatBefore = seaThreat(0, b.x, b.y);
    aiNavalStep(b, { x: 8, y: 8 });
    return { landedHome, arrived, path, threatBefore, safe: seaThreat(0, b.x, b.y) === 0 || seaThreat(0, b.x, b.y) < threatBefore, moved: b.x !== 5 || b.y !== 2 };
  });
  assert.equal(r.landedHome, false, `path ${JSON.stringify(r.path)}`);
  assert.equal(r.arrived, true, `path ${JSON.stringify(r.path)}`);
  assert.equal(r.safe, true);
});

test('siege: an enemy next to a city stops its gold, walls or Masonry keep it paid, and the summary says so', async () => {
  const r = await world(() => {
    const c = state.cities.find(c => c.owner === 0);   // level 1 capital: 2 gold
    const free = cityIncome(c);
    spawnUnit(1, 'warrior', 2, 2);
    const sieged = cityIncome(c);
    state.cities.push({ id: 'c2', name: 'Second', x: 5, y: 1, owner: 0, level: 2, pop: 0, maxPop: 3, isCapital: false });
    const total = calculateIncome(0);                    // 0 + 2
    turnEvents.length = 0; finishRound();
    const logged = turnEvents.some(e => e.pid === 0 && /under siege/.test(e.text));
    c.walls = true; const walls = cityIncome(c);
    c.walls = false; state.players[0].techs.push('masonry'); const masonry = cityIncome(c);
    return { free, sieged, total, logged, walls, masonry };
  });
  assert.deepEqual(r, { free: 2, sieged: 0, total: 2, logged: true, walls: 2, masonry: 2 });
});

test('new units: Spearman braces against cavalry and dragons, Axeman splits shields, Berserker keeps its strength, Swordsman is the all-rounder', async () => {
  const r = await world(() => {
    const dmg = (a, d, setup) => { state.units = []; spawnUnit(0, a, 4, 4); spawnUnit(1, d, 5, 4); const A = getUnitAt(4, 4), B = getUnitAt(5, 4); if (setup) setup(A, B); return combatPreview(A, B); };
    return {
      spearVsKnight: dmg('spearman', 'knight').dmg, warriorVsKnight: dmg('warrior', 'knight').dmg,
      knightIntoSpear: (() => { dmg('knight', 'spearman'); return counterDamage(getUnitAt(5, 4), 10, getUnitAt(4, 4)); })(), knightIntoWarrior: (() => { dmg('knight', 'warrior'); return counterDamage(getUnitAt(5, 4), 10, getUnitAt(4, 4)); })(),
      spearVsDragon: dmg('spearman', 'dragon').dmg, spearVsWarrior: dmg('spearman', 'warrior').dmg, warriorVsWarrior: dmg('warrior', 'warrior').dmg,
      axeVsSpartan: dmg('axeman', 'spartan', (A, B) => { spawnUnit(1, 'warrior', 6, 4); spawnUnit(1, 'warrior', 6, 5); }).dmg,
      swordVsSpartan: dmg('swordsman', 'spartan', (A, B) => { spawnUnit(1, 'warrior', 6, 4); spawnUnit(1, 'warrior', 6, 5); }).dmg,
      axeVsSword: dmg('axeman', 'swordsman').dmg, axeVsArcher: dmg('axeman', 'archer').dmg, warriorVsArcher: dmg('warrior', 'archer').dmg,
      berserkHurt: dmg('berserker', 'warrior', A => { A.hp = 3; }).dmg, berserkFull: dmg('berserker', 'warrior').dmg,
      knightHurt: dmg('knight', 'warrior', A => { A.hp = 4; }).dmg, knightFull: dmg('knight', 'warrior').dmg,
      locked: ['spearman', 'swordsman', 'axeman', 'berserker'].map(t => canTrain(0, t)),
      techs: ['spearman', 'swordsman', 'axeman', 'berserker'].map(unitTech),
      icons: ['spearman', 'swordsman', 'axeman', 'berserker'].every(id => ICONS[UNIT_ICON[id]] && SOLDIER_SPRITES[id] && t('unit.' + id + '.note'))
    };
  });
  assert.ok(r.spearVsKnight > r.warriorVsKnight, `spear ${r.spearVsKnight} vs warrior ${r.warriorVsKnight} into a knight`);
  assert.ok(r.knightIntoSpear > r.knightIntoWarrior, 'a braced spear strikes back harder at a knight');
  assert.ok(r.spearVsDragon > r.spearVsWarrior);
  assert.equal(r.spearVsWarrior, r.warriorVsWarrior, 'no bonus against foot soldiers');
  assert.ok(r.axeVsSpartan > r.swordVsSpartan, `axe ${r.axeVsSpartan} vs sword ${r.swordVsSpartan} into a walled Spartan`);
  assert.ok(r.axeVsSword > r.axeVsArcher - 3, 'cleave pays off against shields');
  assert.equal(r.berserkHurt, r.berserkFull, 'rage: wounds do not weaken a Berserker');
  assert.ok(r.knightHurt < r.knightFull);
  assert.deepEqual(r.locked, [false, false, false, false]);
  assert.deepEqual(r.techs, ['drill', 'smithing', 'forestry', 'fury']);
  assert.equal(r.icons, true);
});

test('new units: the AI trains spearmen against cavalry and axemen against shields when it has them', async () => {
  const r = await world(() => {
    state.settings.difficulty = 'normal';
    state.players[1].techs.push('drill', 'archery', 'forestry', 'smithing');
    state.players[1].gold = 99;
    const city = state.cities.find(c => c.owner === 1);
    const count = () => { const n = {}; for (let i = 0; i < 400; i++) { const t = aiPickUnit(1, city); n[t] = (n[t] || 0) + 1; } return n; };
    const calm = count();
    spawnUnit(0, 'knight', 6, 6); spawnUnit(0, 'rider', 6, 7); spawnUnit(0, 'rider', 7, 6);
    const vsCavalry = count();
    state.units = []; spawnUnit(0, 'swordsman', 6, 6); spawnUnit(0, 'spartan', 6, 7); spawnUnit(0, 'swordsman', 7, 6);
    const vsShields = count();
    return { calm, vsCavalry, vsShields };
  });
  assert.ok((r.vsCavalry.spearman || 0) > 2 * (r.calm.spearman || 1), JSON.stringify(r));
  assert.ok((r.vsShields.axeman || 0) > 2 * (r.calm.axeman || 1), JSON.stringify(r));
  assert.ok((r.calm.swordsman || 0) > 0);
});

test('new realms: each has its own colours, crest, city style, start, perk and AI personality, and every realm can be chosen and played', async () => {
  const r = await world(() => {
    const ids = ['samurai', 'indian', 'chinese', 'knights'];
    const f = id => FACTIONS.find(x => x.id === id);
    const colours = new Set(FACTIONS.map(x => x.color)).size;
    const complete = ids.every(id => f(id) && f(id).crest && ICONS[f(id).crest] && f(id).city && f(id).ai && f(id).ai.text && START_TECH[id] && TECHS[START_TECH[id]].tier === 1 && CB_COLORS[id]);
    const everyAi = FACTIONS.every(x => x.ai && x.ai.text && Object.keys(x.ai.units).every(t => UNIT_TYPES[t]) && x.ai.research.every(t => TECHS[t]));
    // Perks
    const play = id => { state.players[0].faction = f(id); };
    play('chinese'); const capital = cityIncome(state.cities.find(c => c.owner === 0));
    play('indian'); state.players[0].techs.push('farming'); const farmOpt = harvestOption(state.map[2][1], 0); const farm = farmOpt.cost;
    play('gondor'); const farmNormalOpt = harvestOption(state.map[2][1], 0); const farmNormal = farmNormalOpt.cost;
    play('samurai'); spawnUnit(0, 'warrior', 4, 4); spawnUnit(1, 'warrior', 5, 4);
    const a = getUnitAt(4, 4), d = getUnitAt(5, 4);
    const fresh = attackDamage(a, d); a.hp = 9; const scratched = attackDamage(a, d); a.hp = 10;
    play('gondor'); const plain = attackDamage(a, d);
    play('knights'); a.hp = 4; a.moved = false; a.attacked = false; state.map[4][4].owner = 0; finishRound(); const healed = a.hp;
    // Every realm can start a game from the setup cards
    const cards = document.querySelectorAll('.faction-card').length;
    const started = ids.map(id => { selectedFactionId = id; selectedMapMode = 'continental'; initGame(); return state.players[0].faction.id === id && state.units.some(u => u.owner === 0 && u.type === f(id).startUnit) && state.players[0].techs[0] === START_TECH[id] && state.players[0].gold === (id === 'indian' ? 6 : 5); });
    return { colours, complete, everyAi, capital, farm, farmNormal, farmPop: farmOpt.pop, farmNormalPop: farmNormalOpt.pop, fresh, scratched, plain, healed, cards, started, total: FACTIONS.length };
  });
  assert.equal(r.total, 10);
  assert.equal(r.colours, 10, 'every realm has its own colour');
  assert.equal(r.complete, true);
  assert.equal(r.everyAi, true);
  assert.equal(r.capital, 3, 'Chinese capital: level 1 + 2');
  assert.equal(r.farm, r.farmNormal - 1, 'Indian harvests cost 1 less');
  assert.equal(r.farmPop, r.farmNormalPop, 'and grow the usual population');
  assert.equal(r.fresh, r.plain + 1, 'Samurai strike +1 at full health');
  assert.ok(r.scratched <= r.plain, 'no bonus once wounded');
  assert.equal(r.healed, 7, 'Knights of Elysium heal 3');
  assert.equal(r.cards, 10);
  assert.deepEqual(r.started, [true, true, true, true]);
});

test('premium premade worlds: fixed hand-made boards, six capital sites joined by land, no random scatter, Mordor kept off the sea', async () => {
  const r = await world(() => {
    return Object.entries(PREMADE_MAPS).map(([key, m]) => {
      const n = m.rows.length;
      const square = m.rows.every(row => row.length === n) && /^[.fmg~FvrcbW1-6]+$/.test(m.rows.join(''));
      const sites = [];
      m.rows.forEach((row, y) => [...row].forEach((ch, x) => { if (/[1-6]/.test(ch)) sites.push({ x, y }); }));
      // Every capital site can walk to every other (fords, passes and shores leave a land route)
      const land = (x, y) => m.rows[y] && m.rows[y][x] && !'~FW'.includes(m.rows[y][x]);
      const seen = new Set([sites[0].x + ',' + sites[0].y]);
      const queue = [sites[0]];
      while (queue.length) {
        const { x, y } = queue.shift();
        [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].forEach(([dx, dy]) => {
          const k = (x + dx) + ',' + (y + dy);
          if (!seen.has(k) && land(x + dx, y + dy)) { seen.add(k); queue.push({ x: x + dx, y: y + dy }); }
        });
      }
      const joined = sites.every(s => seen.has(s.x + ',' + s.y));
      // A six-realm game on it, with Mordor in the field
      selectedMapMode = key; selectedFactionId = 'mordor';
      Object.assign(setupSettings, { opponents: 5, size: 's' });
      initGame();
      const onSites = state.cities.every(c => sites.some(s => s.x === c.x && s.y === c.y));
      const count = ch => m.rows.join('').split(ch).length - 1;
      const flat = state.map.flat();
      const mordor = state.cities.find(c => state.players[c.owner].faction.id === 'mordor');
      const dryMordor = flat.every(t => t.terrain !== TERRAIN.WATER || Math.max(Math.abs(t.x - mordor.x), Math.abs(t.y - mordor.y)) > 6);
      return {
        key, square, sites: sites.length, joined, onSites, size: state.gridSize === n,
        villages: flat.filter(t => t.hasVillage).length === count('v'),
        ruins: flat.filter(t => t.ruins).length === count('r'),
        cityRuins: flat.filter(t => t.cityRuin).length === count('c') && count('c') >= 1,
        battlefields: flat.filter(t => t.battlefield).length === count('b') && count('b') >= 3,
        gold: flat.filter(t => t.hasGold).length > 0,
        dryMordor,
        card: !!document.querySelector(`.map-card[data-map="${key}"]`)
      };
    });
  });
  assert.ok(r.length >= 3 && r.length <= 6, 'three to six premade worlds');
  r.forEach(m => assert.deepEqual(m, { key: m.key, square: true, sites: 6, joined: true, onSites: true, size: true, villages: true, ruins: true, cityRuins: true, battlefields: true, gold: true, dryMordor: true, card: true }));
});

test('Dragon is the late-game top unit and the Spartan is second: combat power, cost, tech depth and city level', async () => {
  const r = await world(() => {
    // Combat power: health times attack plus defence
    const power = t => UNIT_TYPES[t].maxHp * (UNIT_TYPES[t].atk + UNIT_TYPES[t].def);
    const ranked = Object.keys(UNIT_TYPES).sort((a, b) => power(b) - power(a));
    const costRank = Object.keys(UNIT_TYPES).sort((a, b) => UNIT_TYPES[b].cost - UNIT_TYPES[a].cost);
    // Every tech needed before a unit can be trained
    const depth = t => { const seen = new Set(); const walk = id => { if (!id || seen.has(id)) return; seen.add(id); techReqs(id).forEach(walk); }; walk(unitTech(t)); return seen.size; };
    // A realm that knows everything still cannot raise a Dragon in a small city
    state.players[1].techs = Object.keys(TECHS); state.players[1].gold = 100;
    const city = state.cities[1];
    city.level = 3; const small = Array.from({ length: 30 }, () => aiPickUnit(1, city));
    city.level = 4; const roost = aiPickUnit(1, city);
    // Dragonlore needs Chivalry, Siegecraft (after Masonry) and Smithing
    state.players[0].techs = ['riding', 'chivalry'];
    const locked = techState(0, 'dragonlore');
    state.players[0].techs.push('farming', 'masonry', 'drill', 'smithing');
    const almost = techState(0, 'dragonlore');
    state.players[0].techs.push('siegecraft');
    const open = techState(0, 'dragonlore');
    return { top: ranked.slice(0, 2), costTop: costRank.slice(0, 2), dragonDepth: depth('dragon'), spartanDepth: depth('spartan'), knightDepth: depth('knight'), smallDragon: small.includes('dragon'), roost, locked, almost, open };
  });
  assert.deepEqual(r.top, ['dragon', 'spartan'], 'Dragon strongest, Spartan second');
  assert.deepEqual(r.costTop, ['dragon', 'spartan'], 'and the two most expensive');
  assert.ok(r.dragonDepth >= 7 && r.spartanDepth >= 4 && r.spartanDepth > r.knightDepth, JSON.stringify(r));
  assert.equal(r.smallDragon, false, 'no Dragon from a city below level 4');
  assert.equal(r.roost, 'dragon');
  assert.deepEqual([r.locked, r.almost, r.open], ['locked', 'locked', 'available']);
});

test('ruined cities: placed at start away from capitals; 5 gold revives one as a level 3 city of the unit\'s realm; the AI revives and seeks them', async () => {
  const r = await world(() => {
    const t = state.map[5][5];
    t.cityRuin = true; t.ruinName = 'Emberfall';
    spawnUnit(0, 'warrior', 5, 5);
    const u = getUnitAt(5, 5);
    state.players[0].gold = 4;
    const poor = canReviveCity(u);
    state.players[0].gold = 9; u.moved = true;
    const tired = canReviveCity(u);
    u.moved = false;
    const name = reviveCity(u);
    const c = getCityAt(5, 5);
    const revived = { name, level: c && c.level, owner: c && c.owner, gold: state.players[0].gold, ruinGone: !t.cityRuin, done: u.moved && u.attacked, owned: t.owner === 0, rewards: (c.pendingRewards || []).length };
    // The AI revives a ruin it stands on, and heads for a known one
    const t2 = state.map[2][8]; t2.cityRuin = true; t2.explored = true;
    spawnUnit(1, 'warrior', 8, 2); state.players[1].gold = 6;
    runAITurn(1);
    const aiRevived = !!(getCityAt(8, 2) && getCityAt(8, 2).owner === 1 && getCityAt(8, 2).level === 3);
    // Generated maps: ruins away from every capital
    selectedMapMode = 'continental'; initGame();
    const ruins = state.map.flat().filter(x => x.cityRuin);
    const farFromCapitals = ruins.every(x => state.cities.every(cc => chebyshev(cc.x, cc.y, x.x, x.y) >= 4));
    return { poor, tired, revived, aiRevived, ruinCount: ruins.length, farFromCapitals, named: ruins.every(x => x.ruinName) };
  });
  assert.equal(r.poor, false, 'needs 5 gold');
  assert.equal(r.tired, false, 'must start its turn on the ruin');
  assert.deepEqual(r.revived, { name: 'Emberfall', level: 3, owner: 0, gold: 4, ruinGone: true, done: true, owned: true, rewards: 0 });
  assert.equal(r.aiRevived, true);
  assert.ok(r.ruinCount >= 2 && r.farFromCapitals && r.named, JSON.stringify(r));
});

test('Great Wall: a ridge splits the board 3 sites a side, one thin pass is the only road, no sea route, no flying over; the AI marches through the pass', async () => {
  const r = await world(() => {
    const m = PREMADE_MAPS.greatwall, n = m.rows.length;
    const sites = [];
    m.rows.forEach((row, y) => [...row].forEach((ch, x) => { if (/[1-6]/.test(ch)) sites.push({ x, y }); }));
    const west = sites.filter(s => s.x < n / 2).length;
    // Tiles of the pass: open land on the wall's columns
    const wallCols = [...Array(n).keys()].filter(x => m.rows.filter(row => row[x] === 'W').length >= n - 2);
    const passTiles = [];
    m.rows.forEach((row, y) => wallCols.forEach(x => { if (row[x] !== 'W') passTiles.push({ x, y }); }));
    const passRows = new Set(passTiles.map(p => p.y)).size;
    const passMud = passTiles.length > 0 && passTiles.every(p => m.rows[p.y][p.x] === 'b');
    // Flood over a predicate from a west site
    const flood = ok => {
      const seen = new Set([sites[0].x + ',' + sites[0].y]); const q = [sites[0]];
      while (q.length) {
        const { x, y } = q.shift();
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
          if (nx >= 0 && ny >= 0 && nx < n && ny < n && !seen.has(k) && ok(nx, ny)) { seen.add(k); q.push({ x: nx, y: ny }); }
        }
      }
      return seen;
    };
    const ch = (x, y) => m.rows[y][x];
    const withPass = flood((x, y) => !'~FW'.includes(ch(x, y)));
    const noPass = flood((x, y) => !'~FW'.includes(ch(x, y)) && !passTiles.some(p => p.x === x && p.y === y));
    const eastSites = sites.filter(s => s.x >= n / 2);
    // Water and land together, minus the ridge: still only joined by the pass (no sea route round the wall)
    const anyRoute = flood((x, y) => ch(x, y) !== 'W' && !passTiles.some(p => p.x === x && p.y === y));

    selectedMapMode = 'greatwall'; selectedFactionId = 'gondor';
    Object.assign(setupSettings, { opponents: 5 }); initGame();
    state.units = [];
    const ridge = state.map.flat().find(t => t.ridge);
    // A dragon right next to the ridge cannot land on it or cross it
    const beside = state.map[ridge.y][ridge.x - 1];
    beside.terrain = TERRAIN.PLAINS;
    spawnUnit(0, 'dragon', beside.x, beside.y);
    const dragonTiles = getReachableTiles(getUnitAt(beside.x, beside.y));
    const dragonOk = !dragonTiles.some(t => state.map[t.y][t.x].ridge || t.x > wallCols[wallCols.length - 1]);
    state.units = [];
    // An AI warrior on the west, its target on the east: it walks through the pass
    const target = state.cities.find(c => c.x >= n / 2);
    const start = state.cities.find(c => c.x < n / 2 && c.y < n / 2);
    spawnUnit(1, 'rider', start.x + 1, start.y);
    const u = state.units[state.units.length - 1];
    for (let i = 0; i < 25 && u.x <= wallCols[wallCols.length - 1]; i++) { u.moved = false; u.attacked = false; aiStepToward(u, target); }
    return { sites: sites.length, west, wallThick: wallCols.length, passRows, passMud, joined: eastSites.every(s => withPass.has(s.x + ',' + s.y)),
      cutByPass: eastSites.every(s => !noPass.has(s.x + ',' + s.y)), noSeaRoute: eastSites.every(s => !anyRoute.has(s.x + ',' + s.y)),
      dragonOk, crossed: u.x > wallCols[wallCols.length - 1], standsOnRidge: state.map.flat().some(t => t.ridge && getUnitAt(t.x, t.y)) };
  });
  assert.deepEqual(r, { sites: 6, west: 3, wallThick: r.wallThick, passRows: 1, passMud: true, joined: true, cutByPass: true, noSeaRoute: true, dragonOk: true, crossed: true, standsOnRidge: false });
  assert.ok(r.wallThick >= 4, 'a thick wall');
});

test('opponents 1-9: ten realms fit every generated map (board grows past 6), premade worlds cap at their 5 rivals, the setup picker follows', async () => {
  const r = await world(() => {
    const out = [];
    ['sw_mountains', 'continental', 'archipelago'].forEach(mode => ['s', 'm', 'l'].forEach(size => {
      selectedMapMode = mode; Object.assign(setupSettings, { opponents: 9, size, humans: 1 }); initGame();
      const caps = state.cities;
      let minGap = 99;
      caps.forEach((a, i) => caps.slice(i + 1).forEach(b => { minGap = Math.min(minGap, chebyshev(a.x, a.y, b.x, b.y)); }));
      const islands = new Set(caps.map(c => landmass(c.x, c.y))).size;
      out.push({ mode, size, N: state.gridSize, base: MAP_SIZES[mode][size], realms: state.players.length, factions: new Set(state.players.map(p => p.faction.id)).size,
        onLand: caps.every(c => !isWater(c.x, c.y)), minGap, islands });
    }));
    // Six realms keep the old board sizes
    selectedMapMode = 'continental'; Object.assign(setupSettings, { opponents: 5, size: 'm' }); initGame();
    const six = state.gridSize;
    // Premade: asking for 9 plays with 5
    selectedMapMode = 'greatwall'; Object.assign(setupSettings, { opponents: 9, size: 'm' }); initGame();
    const premade = state.players.length;
    // The picker: 9 buttons; on a premade world 6-9 are disabled and the note explains
    document.querySelector('.map-card[data-map="greatwall"]').click();
    const btns = [...document.querySelectorAll('#opponents-seg .seg-btn')];
    const disabled = btns.filter(b => b.disabled).map(b => b.dataset.opponents).join('');
    const note = !document.getElementById('opponents-note').hidden && document.getElementById('opponents-note').textContent;
    const shown = btns.find(b => b.classList.contains('selected')).dataset.opponents;
    document.querySelector('.map-card[data-map="continental"]').click();
    const freed = btns.filter(b => b.disabled).length;
    return { out, six, premade, buttons: btns.length, disabled, note, shown, freed };
  });
  r.out.forEach(m => {
    assert.equal(m.realms, 10, m.mode); assert.equal(m.factions, 10);
    assert.ok(m.N > m.base && m.N <= 48, `${m.mode} ${m.size} grows: ${m.N}`);
    assert.ok(m.onLand && m.minGap >= 4, JSON.stringify(m));
    if (m.mode === 'archipelago') assert.ok(m.islands >= 8, 'realms mostly on their own islands: ' + JSON.stringify(m));
  });
  assert.equal(r.six, 24);
  assert.equal(r.premade, 6);
  assert.equal(r.buttons, 9);
  assert.equal(r.disabled, '6789');
  assert.match(r.note, /6 capital sites, so at most 5 rivals\. Playing with 5/);
  assert.equal(r.shown, '5');
  assert.equal(r.freed, 0);
});

test('Extreme difficulty: Hard\'s tactics plus a bigger economy and faster research, for AI realms only; offered on the setup screen', async () => {
  const r = await world(() => {
    const E = DIFFICULTY.extreme, H = DIFFICULTY.hard;
    const tactics = ['defend', 'focus', 'retreat', 'plan', 'gather', 'escort', 'huntHuman'].every(k => E[k]);
    const richer = E.income > H.income && E.budget > H.budget && E.knightChance >= H.knightChance && E.startGold > 0;
    state.settings.difficulty = 'extreme';
    state.players[1].faction = state.players[0].faction; // same realm, so only the level differs
    const humanCost = techCost(0, 'smithing'), aiCost = techCost(1, 'smithing');
    state.settings.difficulty = 'hard';
    const hardCost = techCost(1, 'smithing');
    state.settings.difficulty = 'extreme';
    const g0 = state.players[1].gold;
    runAITurn(1);
    const afterFirst = state.players[1].startBonus === true;
    state.players[1].gold = 0; runAITurn(1);
    const once = state.players[1].gold <= 1; // no second bonus (it may still collect nothing else here)
    document.querySelector('[data-difficulty="extreme"]').click();
    return { tactics, richer, humanCost, aiCost, hardCost, afterFirst, once, g0, picked: setupSettings.difficulty, label: E.label };
  });
  assert.ok(r.tactics && r.richer, JSON.stringify(r));
  assert.ok(r.aiCost < r.hardCost && r.humanCost === r.hardCost, `tech: human ${r.humanCost}, hard ${r.hardCost}, extreme ${r.aiCost}`);
  assert.ok(r.afterFirst && r.once);
  assert.equal(r.picked, 'extreme');
  assert.equal(r.label, 'Extreme');
});

test('battlefields: a fight touching a mud patch makes every unit on that patch a Veteran (both sides, once); fights elsewhere do not; the AI picks mud fights; generated maps place patches', async () => {
  const r = await world(() => {
    state.units = [];
    state.map.flat().forEach(t => { t.battlefield = false; });
    [[5, 5], [6, 5], [5, 6], [6, 6]].forEach(([x, y]) => { const t = state.map[y][x]; t.terrain = TERRAIN.PLAINS; t.hasVillage = false; t.ruins = false; t.battlefield = true; });
    [[4, 4], [3, 3], [8, 3], [9, 3]].forEach(([x, y]) => { const t = state.map[y][x]; t.terrain = TERRAIN.PLAINS; t.battlefield = false; });
    spawnUnit(0, 'knight', 5, 5); spawnUnit(0, 'archer', 5, 6); spawnUnit(0, 'warrior', 4, 4);
    spawnUnit(1, 'spartan', 6, 5); spawnUnit(1, 'warrior', 6, 6);
    const at = (x, y) => getUnitAt(x, y);
    const hp0 = at(5, 6).maxHp;
    attackTile(at(5, 5), 6, 5);
    const onMud = [[5, 5], [5, 6], [6, 5], [6, 6]].map(([x, y]) => at(x, y)).filter(Boolean);
    const allVets = onMud.every(u => u.veteran), offMud = at(4, 4).veteran, archerHp = at(5, 6).maxHp - hp0;
    // Again: no second promotion
    at(5, 6).attacked = false; attackTile(at(5, 6), 6, 6);
    const once = at(5, 6) ? at(5, 6).maxHp - hp0 : 5;
    // A fight away from mud promotes no one
    spawnUnit(0, 'warrior', 8, 3); spawnUnit(1, 'warrior', 9, 3);
    attackTile(at(8, 3), 9, 3);
    const dry = [at(8, 3), at(9, 3)].filter(Boolean).some(u => u.veteran);
    // AI: two equal targets, one on mud next to its own fresh units
    state.units = [];
    // The attacker stands on dry land at (4,4), its friends on the mud
    spawnUnit(1, 'warrior', 4, 4); spawnUnit(1, 'warrior', 5, 6); spawnUnit(1, 'warrior', 6, 6);
    spawnUnit(0, 'warrior', 5, 5); spawnUnit(0, 'warrior', 3, 3);
    state.players[1].provoked = true;
    const mudTarget = at(5, 5), dryTarget = at(3, 3);
    aiAttack(at(4, 4));
    // (the mud target is promoted and healed too, so look at the AI's own units on the mud)
    const aiChoseMud = at(5, 6).veteran && at(6, 6).veteran && dryTarget.hp === dryTarget.maxHp && !!mudTarget;
    // Generated maps: at least two patches of 3-5 tiles, none on a city
    selectedMapMode = 'continental'; Object.assign(setupSettings, { opponents: 3, size: 'm' }); initGame();
    const seen = new Set(); const patches = [];
    state.map.flat().filter(t => t.battlefield).forEach(t => { if (seen.has(t)) return; const p = battlefieldPatch(t.x, t.y); p.forEach(x => seen.add(x)); patches.push(p.length); });
    const noCity = state.map.flat().every(t => !t.battlefield || !getCityAt(t.x, t.y));
    const noFarm = harvestKind(state.map.flat().find(t => t.battlefield)) === null;
    return { onMud: onMud.length, allVets, offMud: !!offMud, archerHp, once, dry, aiChoseMud, patches, noCity, noFarm };
  });
  assert.ok(r.onMud >= 3 && r.allVets, JSON.stringify(r));
  assert.equal(r.offMud, false);
  assert.equal(r.archerHp, 5);
  assert.equal(r.once, 5);
  assert.equal(r.dry, false);
  assert.equal(r.aiChoseMud, true, JSON.stringify(r));
  assert.ok(r.patches.length >= 2 && r.patches.every(n => n >= 3 && n <= 5 * 2), JSON.stringify(r.patches));
  assert.ok(r.noCity && r.noFarm);
});

test('AI tie-breaks have no direction: equally near frontier tiles are picked in every quadrant, not the first one scanned', async () => {
  const r = await world(() => {
    const q = { nw: 0, ne: 0, sw: 0, se: 0 };
    for (let s = 0; s < 80; s++) {
      state.tieSalt = s * 13.7; state.aiSeen = {};
      const seen = aiSeenMap(1); seen.fill(0);
      for (let y = 3; y <= 6; y++) for (let x = 3; x <= 6; x++) seen[y * 10 + x] = 1; // a seen 4x4 core
      const f = aiFrontier(1, { x: 4.5, y: 4.5 });
      q[(f.y < 4.5 ? 'n' : 's') + (f.x < 4.5 ? 'w' : 'e')]++;
    }
    return q;
  });
  Object.entries(r).forEach(([k, n]) => assert.ok(n >= 8, `${k}: ${JSON.stringify(r)}`));
});

test('end-of-game stats: kills, losses and score history are tracked, saved and shown with a breakdown, a chart and the ranking; the goal is stated', async () => {
  const r = await world(() => {
    selectedMapMode = 'continental'; Object.assign(setupSettings, { opponents: 3, size: 's', difficulty: 'normal', mode: 'domination' });
    initGame(); showScreen(null);
    const goal = goalText();
    const trained0 = state.stats.players[0].trained;
    for (let i = 0; i < 6 && !state.gameOver; i++) endTurn();
    // A fight we win
    const c = state.cities[0];
    state.units = state.units.filter(u => chebyshev(u.x, u.y, c.x, c.y) > 3);
    const t1 = state.map[c.y][c.x + 1], t2 = state.map[c.y][c.x + 2]; [t1, t2].forEach(t => { t.terrain = TERRAIN.PLAINS; t.battlefield = false; });
    spawnUnit(0, 'knight', c.x + 1, c.y); spawnUnit(1, 'warrior', c.x + 2, c.y); getUnitAt(c.x + 2, c.y).hp = 1;
    attackTile(getUnitAt(c.x + 1, c.y), c.x + 2, c.y);
    const kills = state.stats.players[0].kills, lost1 = state.stats.players[1].lost, rows = state.stats.history.length;
    state.players[0].startBonus = true;
    saveGame(); loadGame();
    const kept = state.stats.players[0].kills === kills && state.stats.history.length === rows && state.players[0].startBonus === true;
    state.gameOver = 'victory'; showGameOver();
    const box = document.getElementById('gameover-details');
    return { goal, trained0, kills, lost1, rows, kept, lines: box.querySelectorAll('polyline').length, ranks: box.querySelectorAll('.go-rank li').length, me: !!box.querySelector('.go-rank li.me'), segs: box.querySelectorAll('.bd-seg').length, text: box.textContent, players: state.players.length,
      extreme: SCORE_BONUS.extreme > SCORE_BONUS.hard };
  });
  assert.match(r.goal, /Conquest: take every rival city\. 3 rival realms left/);
  assert.equal(r.trained0, 0, 'starting units are not counted as trained');
  assert.ok(r.kills >= 1 && r.lost1 >= 1 && r.rows >= 5, JSON.stringify(r));
  assert.ok(r.kept, 'stats survive save and load');
  assert.equal(r.lines, r.players); assert.equal(r.ranks, r.players); assert.ok(r.me); assert.equal(r.segs, 4);
  assert.match(r.text, /enemies defeated/);
  assert.ok(r.extreme);
});

test('achievements unlock once in solo games, persist locally, skip pass-and-play and simulations, and list on their own screen', async () => {
  const r = await world(() => {
    localStorage.removeItem(APP_CONFIG.SAVE_KEY + '.achievements');
    selectedMapMode = 'continental'; Object.assign(setupSettings, { opponents: 2, size: 's', difficulty: 'hard', mode: 'domination' });
    initGame(); showScreen(null);
    const c = state.cities.find(x => x.owner === 0);
    spawnUnit(0, 'dragon', c.x, c.y);
    const first = checkAchievements(), again = checkAchievements();
    state.simulation = true; state.units.find(u => u.owner === 0).veteran = true;
    const sim = checkAchievements(); state.simulation = false;
    state.gameOver = 'victory'; state.turn = 12; showGameOver();
    const got = achievementsUnlocked();
    openAchievements();
    const rows = document.querySelectorAll('#ach-body .ach-row').length, gotRows = document.querySelectorAll('#ach-body .ach-row.got').length;
    const count = document.getElementById('ach-count').textContent;
    // Pass-and-play never unlocks
    localStorage.removeItem(APP_CONFIG.SAVE_KEY + '.achievements');
    Object.assign(setupSettings, { humans: 2 });
    initGame(); showScreen(null);
    const hs = checkAchievements(), hsDirect = unlockAchievement('dragon');
    Object.assign(setupSettings, { humans: 1 });
    return { first, again, sim, got, rows, gotRows, count, hs, hsDirect, total: ACHIEVEMENTS.length, ids: new Set(ACHIEVEMENTS.map(a => a.id)).size };
  });
  assert.ok(r.first.includes('dragon'), JSON.stringify(r.first));
  assert.deepEqual(r.again, [], 'each unlocks once');
  assert.deepEqual(r.sim, [], 'simulations never unlock');
  for (const id of ['dragon', 'conqueror', 'swift', 'hard', 'veteran']) assert.ok(r.got[id], id);
  assert.ok(!r.got.extreme && !r.got.chronicler);
  assert.equal(r.rows, r.total); assert.equal(r.ids, r.total); assert.equal(r.gotRows, Object.keys(r.got).length);
  assert.equal(r.count, `${r.gotRows} / ${r.total}`);
  assert.deepEqual(r.hs, []); assert.equal(r.hsDirect, false);
});

test('Daily Realm: the date fixes the world, realm and start; your own setup and the random source come back; the best score per day is kept', async () => {
  const r = await world(() => {
    const random = Math.random;
    localStorage.removeItem(APP_CONFIG.SAVE_KEY + '.daily');
    selectedFactionId = 'elves'; selectedMapMode = 'continental'; Object.assign(setupSettings, { opponents: 5, size: 's', difficulty: 'hard', mode: 'domination' });
    const snap = () => JSON.stringify({ t: state.map.map(row => row.map(t => t.terrain + (t.village ? 'v' : '') + (t.resource || '')).join('')), c: state.cities.map(c => [c.x, c.y, c.owner]), f: state.players.map(p => p.faction.id) });
    startDaily('2026-11-22'); const a = snap(), s1 = { ...state.settings }, mapA = state.mapMode, me = state.players[0].faction.id;
    startDaily('2026-11-22'); const b = snap();
    const restored = selectedFactionId === 'elves' && selectedMapMode === 'continental' && setupSettings.opponents === 5 && setupSettings.difficulty === 'hard' && Math.random === random;
    saveGame(); loadGame(); const kept = state.settings.daily === '2026-11-22';
    const days = Array.from({ length: 14 }, (_, i) => dailySetup(`2026-12-${String(i + 1).padStart(2, '0')}`));
    const r1 = recordDaily('2026-11-22', 900), r2 = recordDaily('2026-11-22', 400), r3 = recordDaily('2026-11-22', 1200);
    showScreen(null); state.gameOver = 'victory'; showGameOver();
    const goStat = document.getElementById('gameover-stats').textContent, desc = document.getElementById('gameover-desc').textContent;
    return { same: a === b, s1, mapA, me, setup: dailySetup('2026-11-22'), restored, kept, maps: new Set(days.map(d => d.map)).size, factions: new Set(days.map(d => d.faction)).size, r1, r2, r3, best: dailyBest('2026-11-22'), goStat, desc, label: dailyLabel('2026-11-22'), key: dailyKey(new Date(2026, 0, 5)) };
  });
  assert.ok(r.same, 'the same day gives the same world');
  assert.equal(r.mapA, r.setup.map); assert.equal(r.me, r.setup.faction);
  assert.equal(r.s1.opponents, 3); assert.equal(r.s1.difficulty, 'normal'); assert.equal(r.s1.mode, 'chronicle'); assert.equal(r.s1.daily, '2026-11-22');
  assert.ok(r.restored, 'the player\'s own setup and Math.random are restored');
  assert.ok(r.kept, 'the daily tag survives save and load');
  assert.ok(r.maps >= 4 && r.factions >= 5, JSON.stringify(r));
  assert.deepEqual([r.r1, r.r2, r.r3], [900, 900, 1200]);
  assert.ok(r.best >= 1200);
  assert.match(r.goStat, /Daily 2026-11-22 · best/); assert.match(r.desc, /Daily Realm: .+ · /);
  assert.equal(r.key, '2026-01-05');
});

test('launcher links open on top of the launcher: How to play, Settings and Achievements are visible, not hidden behind it', async () => {
  const r = await world(() => {
    showScreen('launcher-screen');
    return [['btn-launcher-codex', 'codex-screen'], ['btn-launcher-settings', 'settings-screen'], ['btn-launcher-ach', 'ach-screen']].map(([btn, screen]) => {
      document.getElementById(btn).click();
      const top = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
      const ok = !!top && !!top.closest('#' + screen);
      document.getElementById(screen).style.display = 'none';
      return [btn, ok];
    });
  });
  for (const [btn, ok] of r) assert.ok(ok, btn + ' opens behind the launcher');
});

test('Southwest Mountains always has a mountain rival, drawn fairly: Dwarves and Mordor get about the same number of seats', async () => {
  const r = await world(() => {
    const seats = { dwarves: 0, mordor: 0 }; let missing = 0;
    for (let g = 0; g < 200; g++) {
      selectedMapMode = 'sw_mountains'; selectedFactionId = ['gondor', 'rohan', 'elves', 'azure', 'samurai', 'indian', 'chinese', 'knights'][g % 8];
      Object.assign(setupSettings, { opponents: 3, size: 's', difficulty: 'normal', mode: 'domination' });
      initGame();
      const ids = state.players.slice(1).map(p => p.faction.id);
      if (!ids.includes('dwarves') && !ids.includes('mordor')) missing++;
      ids.forEach(id => { if (id in seats) seats[id]++; });
    }
    selectedFactionId = 'dwarves'; initGame(); const vsDwarves = state.players.slice(1).some(p => p.faction.id === 'mordor' || p.faction.id === 'dwarves');
    return { seats, missing, vsDwarves };
  });
  assert.equal(r.missing, 0);
  assert.ok(r.vsDwarves);
  const ratio = r.seats.mordor / r.seats.dwarves;
  assert.ok(ratio > 0.75 && ratio < 1.33, JSON.stringify(r.seats));
});

test('Dominion: the Crown Stone sits mid-board (the whole pass on the Great Wall); holding it alone for the set rounds wins, a rival on it stops the count, and it survives a save', async () => {
  const r = await world(() => {
    const out = {};
    selectedMapMode = 'greatwall'; Object.assign(setupSettings, { opponents: 3, size: 'm', difficulty: 'normal', mode: 'dominion' });
    initGame(); showScreen(null);
    out.wall = state.crown.tiles.map(t => `${t.x},${t.y}`).join(' ');
    out.wallStones = state.map.flat().filter(t => t.crownStone).length;
    selectedMapMode = 'continental'; initGame(); showScreen(null);
    const N = state.gridSize, c = (N - 1) / 2;
    out.tiles = state.crown.tiles.length;
    out.land = state.crown.tiles.every(t => !isWater(t.x, t.y) && !getCityAt(t.x, t.y));
    out.central = state.crown.tiles.every(t => Math.hypot(t.x - c, t.y - c) <= N / 4);
    out.goal = goalText(); out.chip = !document.getElementById('hud-crown').hidden; out.chipText = document.getElementById('hud-crown-text').textContent;
    // Clear the crown ground and put a rival there just before it wakes
    const tile = state.crown.tiles[0];
    state.units = state.units.filter(u => !onCrown(u.x, u.y));
    state.turn = DOMINION.opens - 1;
    spawnUnit(1, 'warrior', tile.x, tile.y);
    const counts = [];
    for (let i = 0; i < DOMINION.rounds - 1; i++) { finishRound(); counts.push(state.crown.held); }
    // One of ours steps on: contested, the count stops
    const free = state.crown.tiles.find(t => !getUnitAt(t.x, t.y));
    spawnUnit(0, 'warrior', free.x, free.y);
    finishRound(); out.contested = state.crown.held; out.holderAfter = state.crown.holder;
    state.units = state.units.filter(u => !(u.owner === 0 && onCrown(u.x, u.y)));
    saveGame(); loadGame(); out.saved = !!state.crown && state.crown.tiles.length === out.tiles;
    for (let i = 0; i < DOMINION.rounds && !state.gameOver; i++) finishRound();
    out.counts = counts; out.over = state.gameOver; out.winner = state.winner;
    out.codex = codexHTML().includes('Dominion');
    // Conquest games have no crown
    Object.assign(setupSettings, { mode: 'domination' }); initGame(); out.none = state.crown === null && !state.map.flat().some(t => t.crown);
    return out;
  });
  assert.equal(r.wall, '10,11 11,11 12,11 13,11'); assert.equal(r.wallStones, 2);
  assert.ok(r.tiles >= 1 && r.tiles <= 9 && r.land && r.central, JSON.stringify(r));
  assert.match(r.goal, /Dominion: from turn 10, hold the gold Crown Stone/);
  assert.ok(r.chip); assert.match(r.chipText, /Crown Stone/);
  assert.deepEqual(r.counts, [1, 2, 3, 4, 5], 'the count starts when the stone wakes');
  assert.equal(r.contested, 0); assert.equal(r.holderAfter, null);
  assert.ok(r.saved);
  assert.equal(r.over, 'defeat'); assert.equal(r.winner, 1);
  assert.ok(r.codex); assert.ok(r.none);
});

test('Dominion AI: rivals head for the Crown Stone before it wakes and a unit on it stays put', async () => {
  const r = await world(() => {
    selectedMapMode = 'continental'; Object.assign(setupSettings, { opponents: 1, size: 's', difficulty: 'normal', mode: 'dominion' });
    initGame(); showScreen(null);
    state.simulation = true;
    const stone = state.crown.tiles[0];
    // A lone AI rider 4 tiles from the crown, nothing else nearby
    state.units = state.units.filter(u => u.owner !== 1 || getCityAt(u.x, u.y));
    let spot = null;
    for (let y = 0; y < state.gridSize && !spot; y++) for (let x = 0; x < state.gridSize && !spot; x++) {
      if (chebyshev(x, y, stone.x, stone.y) === 4 && !isWater(x, y) && !getUnitAt(x, y) && !getCityAt(x, y) && !state.map[y][x].hasVillage && !state.map[y][x].ruins && !state.map[y][x].cityRuin) spot = { x, y };
    }
    const u = spawnUnit(1, 'rider', spot.x, spot.y) || getUnitAt(spot.x, spot.y);
    state.map.flat().forEach(t => { t.hasVillage = false; t.ruins = null; t.cityRuin = false; });
    state.turn = DOMINION.opens - 2;
    const d0 = chebyshev(u.x, u.y, stone.x, stone.y);
    const path = []; for (let i = 0; i < 4; i++) { u.moved = false; u.attacked = false; runAITurn(1); path.push([u.x, u.y, chebyshev(u.x, u.y, stone.x, stone.y), state.units.includes(u)]); }
    window.__path = path;
    const on = onCrown(u.x, u.y), at = [u.x, u.y];
    u.moved = false; u.attacked = false; runAITurn(1);
    return { d0, on, stayed: u.x === at[0] && u.y === at[1], path: JSON.stringify(window.__path), u: JSON.stringify(u).slice(0, 200) };
  });
  assert.equal(r.d0, 4);
  assert.ok(r.on, "the rider reached the crown ground " + r.path + r.u);
  assert.ok(r.stayed, 'and holds it');
});

test('Elves start with 7 gold, Samurai spearmen cost 1 less, and Indian AI leans on swordsmen as well as spears', async () => {
  const r = await world(() => {
    const gold = {};
    ['gondor', 'elves', 'indian', 'azure', 'samurai'].forEach(id => { selectedFactionId = id; selectedMapMode = 'continental'; Object.assign(setupSettings, { opponents: 2, size: 's', mode: 'domination' }); initGame(); gold[id] = state.players[0].gold; });
    selectedFactionId = 'samurai'; initGame();
    const spear = unitCost(0, 'spearman');
    selectedFactionId = 'gondor'; initGame();
    const spearNorm = unitCost(0, 'spearman');
    const lean = FACTIONS.find(f => f.id === 'indian').ai;
    return { gold, spear, spearNorm, swords: lean.units.swordsman, research: lean.research };
  });
  assert.equal(r.gold.gondor, 5); assert.equal(r.gold.elves, 7); assert.equal(r.gold.indian, 6); assert.equal(r.gold.azure, 8); assert.equal(r.gold.samurai, 5);
  assert.equal(r.spear, r.spearNorm - 1);
  assert.ok(r.swords >= 1.3); assert.ok(r.research.includes('smithing'));
});
