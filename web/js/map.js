// ==========================================
// 3. MAP GENERATOR (CUSTOM LORE RULES)
// ==========================================
function pseudoNoise(x, y, seed) {
  const n = Math.sin(x * 12.9898 + y * 78.233 + seed * 37.719) * 43758.5453;
  return n - Math.floor(n);
}

function smoothNoise(x, y, seed) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const a = pseudoNoise(ix, iy, seed);
  const b = pseudoNoise(ix + 1, iy, seed);
  const c = pseudoNoise(ix, iy + 1, seed);
  const d = pseudoNoise(ix + 1, iy + 1, seed);
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  return a * (1 - ux) * (1 - uy) + b * ux * (1 - uy) + c * (1 - ux) * uy + d * ux * uy;
}

function initGame() {
  if (typeof hideTip === 'function') hideTip();
  const isSWMountains = selectedMapMode === 'sw_mountains';
  const premade = typeof PREMADE_MAPS !== 'undefined' && PREMADE_MAPS[selectedMapMode] ? selectedMapMode : null;
  state.settings = { ...DEFAULT_SETTINGS, ...setupSettings };
  // Medium keeps the concept's sizes (Southwest Mountains 30×30)
  const rivals = Math.min(maxRivals(selectedMapMode), Math.max(1, state.settings.opponents));
  const N = boardSize(selectedMapMode, state.settings.size, rivals + 1);
  state.gridSize = N;
  const humans = Math.min(rivals + 1, Math.max(1, state.settings.humans));
  state.current = 0;
  state.handoff = false;
  state.fog = null;
  state.aiSeen = {};
  state.winner = null;
  turnEvents.length = 0;
  state.map = [];
  state.units = [];
  state.cities = [];
  state.turn = 1;
  state.mapMode = selectedMapMode;
  state.gameOver = null;
  state.selectedTile = null;
  state.selectedUnit = null;
  state.validMoves = [];
  state.validAttacks = [];

  const seed = Math.random() * 1000;
  state.tieSalt = Math.random() * 1000; // AI tie-breaks (vision.js tieBreak)

  // Build Active Factions (the player and 1 to 9 rivals)
  const playerFaction = FACTIONS.find(f => f.id === selectedFactionId);
  const otherFactions = FACTIONS.filter(f => f.id !== selectedFactionId);
  // Southwest Mountains always has a mountain rival (Dwarves or Mordor). When none was
  // drawn: the other one if you play a mountain realm, else a fair coin (always
  // picking Mordor gave it about 1.5x the seats of other realms in the simulator)
  const aiPool = shuffle(otherFactions).slice(0, rivals);
  if (isSWMountains && !aiPool.some(f => f.id === 'dwarves' || f.id === 'mordor')) {
    const pick = selectedFactionId === 'mordor' ? 'dwarves' : selectedFactionId === 'dwarves' ? 'mordor' : (Math.random() < 0.5 ? 'dwarves' : 'mordor');
    aiPool[0] = FACTIONS.find(f => f.id === pick);
  }

  const activeFactions = [playerFaction, ...aiPool];
  state.players = activeFactions.map((f, idx) => ({
    id: idx,
    faction: f,
    isHuman: idx < humans, // pass-and-play: the first realms after yours are the other players
    gold: f.id === 'azure' ? 8 : f.id === 'elves' ? 7 : f.id === 'indian' ? 6 : 5,
    alive: true,
    techs: [START_TECH[f.id]]
  }));

  // Generate Terrain Grid with REDUCED SEA LEVEL
  for (let y = 0; y < N; y++) {
    const row = [];
    for (let x = 0; x < N; x++) {
      const elev = smoothNoise(x * 0.16, y * 0.16, seed) * 0.7 + smoothNoise(x * 0.35, y * 0.35, seed + 5) * 0.3;
      let terrain = TERRAIN.PLAINS;
      let hasGold = false;
      const hasVillage = false;

      if (selectedMapMode === 'archipelago') {
        // Islands: a high sea level on a finer pattern
        const isle = smoothNoise(x * 0.24, y * 0.24, seed) * 0.75 + smoothNoise(x * 0.5, y * 0.5, seed + 9) * 0.25;
        if (isle < 0.5) terrain = TERRAIN.WATER;
        else if (isle > 0.8) { terrain = TERRAIN.MOUNTAIN; hasGold = Math.random() < 0.4; } else if (isle > 0.66) terrain = TERRAIN.FOREST;
      } else if (isSWMountains) {
        // Southwest quadrant (low x, high y in isometric screen space -> x < N*0.52 && y > N*0.45)
        const inSWZone = (x < N * 0.55 && y > N * 0.42);
        if (inSWZone && elev > 0.36) {
          terrain = TERRAIN.MOUNTAIN;
          // Rule: 50% of the time there is gold in the southwest mountains
          hasGold = Math.random() < 0.50;
        } else if (elev < 0.14) {
          // Very low sea threshold -> minimal sea
          terrain = TERRAIN.WATER;
        } else if (elev > 0.76) {
          terrain = TERRAIN.MOUNTAIN;
          hasGold = Math.random() < 0.50;
        } else if (elev > 0.56) {
          terrain = TERRAIN.FOREST;
        } else {
          terrain = TERRAIN.PLAINS;
        }
      } else {
        // Continental map with reduced sea (< 0.15 instead of 0.32)
        if (elev < 0.15) {
          terrain = TERRAIN.WATER;
        } else if (elev > 0.72) {
          terrain = TERRAIN.MOUNTAIN;
          hasGold = Math.random() < 0.35;
        } else if (elev > 0.54) {
          terrain = TERRAIN.FOREST;
        } else {
          terrain = TERRAIN.PLAINS;
        }
      }

      row.push({
        x, y,
        terrain,
        hasGold,
        hasVillage,
        owner: null,
        explored: false
      });
    }
    state.map.push(row);
  }

  if (state.mapMode === 'archipelago') carveChannels(N, state.players.length, seed);
  // Premium premade worlds replace the generated terrain with their fixed board
  if (premade) applyPremadeMap(premade);
  const sites = premade ? premadeSpawns(premade, state.players) : null;
  // Spawn Capitals according to Faction & Terrain Rules
  landCache = null; // landmasses of the new terrain
  const usedCoords = [];
  state.players.forEach((p, idx) => {
    const spawn = sites ? sites[idx] : findSpawnTile(p.faction, N, isSWMountains, usedCoords, state.players.length);
    usedCoords.push(spawn);

    const tile = state.map[spawn.y][spawn.x];
    tile.terrain = p.faction.id === 'mordor' ? TERRAIN.ASHLAND : TERRAIN.PLAINS;
    tile.hasGold = false;
    tile.owner = p.id;

    // Rule: When a person (or AI) chooses Mordor, there is NEVER a sea near it
    if (p.faction.id === 'mordor') {
      enforceLandlockedMordor(spawn.x, spawn.y, N);
      landCache = null;
    }

    // Create Capital City
    state.cities.push({
      id: 'city_' + idx,
      name: p.faction.name + ' Capital',
      x: spawn.x,
      y: spawn.y,
      owner: p.id,
      level: 1,
      pop: 0,
      maxPop: 2,
      isCapital: true
    });

    if (state.mapMode === 'archipelago') { carveChannels(N, state.players.length, seed); landCache = null; } // Mordor's dry land must not bridge the sea
    claimTerritory(p.id, spawn.x, spawn.y);

    // Spawn Starting Vanguard Unit
    spawnUnit(p.id, p.faction.startUnit, spawn.x, spawn.y);
  });

  // Fish shoals on some coastal water (premade worlds place their own fish, villages and ruins)
  for (let y = 0; y < N && !premade; y++) {
    for (let x = 0; x < N; x++) {
      const t = state.map[y][x];
      if (t.terrain !== TERRAIN.WATER) continue;
      const coastal = [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dx, dy]) => inBounds(x + dx, y + dy) && state.map[y + dy][x + dx].terrain !== TERRAIN.WATER);
      if (coastal && Math.random() < 0.2) t.fish = true;
    }
  }

  // Scatter Neutral Villages on Land
  for (let y = 2; y < N - 2 && !premade; y++) {
    for (let x = 2; x < N - 2; x++) {
      const t = state.map[y][x];
      if (t.terrain !== TERRAIN.WATER && t.terrain !== TERRAIN.MOUNTAIN && t.owner === null) {
        const farFromCities = state.cities.every(c => Math.hypot(c.x - x, c.y - y) >= 4);
        if (farFromCities && Math.random() < 0.045) {
          t.hasVillage = true;
          t.terrain = TERRAIN.PLAINS;
        }
      }
    }
  }

  // Ancient ruins on open land away from cities and villages (a few per map)
  const ruinCap = Math.max(2, Math.floor(N / 5));
  let ruins = 0;
  for (let y = 1; y < N - 1 && ruins < ruinCap && !premade; y++) {
    for (let x = 1; x < N - 1 && ruins < ruinCap; x++) {
      const t = state.map[y][x];
      if (t.terrain !== TERRAIN.PLAINS && t.terrain !== TERRAIN.ASHLAND) continue;
      if (t.owner !== null || t.hasVillage) continue;
      if (state.cities.some(c => chebyshev(c.x, c.y, x, y) < 3)) continue;
      if (Math.random() < 0.025) { t.ruins = true; ruins++; }
    }
  }

  // Ruined cities to revive (premade maps place their own)
  if (!premade) placeCityRuins(N);
  // Battlefields: mud patches between capitals (premade maps mark their own)
  if (!premade) placeBattlefields(N);

  // Stats start now: the starting units were not trained
  placeCrown(); // Dominion mode only
  state.stats = newStats(state.players.length);
  revealFog(0);
  centerCameraOnCapital();
  updateHUD();
  showToast(state.settings.mode === 'chronicle' ? t('toast.enterChronicle', { name: playerFaction.name, n: CHRONICLE_TURNS }) : state.settings.mode === 'dominion' ? t('toast.enterDominion', { name: playerFaction.name, opens: DOMINION.opens, rounds: DOMINION.rounds }) : t('toast.enterConquest', { name: playerFaction.name }), 'flag');
}

function findSpawnTile(faction, N, isSWMountains, usedCoords, realms = 4) {
  const isMountainFaction = (faction.id === 'mordor' || faction.id === 'dwarves');
  let best = { x: Math.floor(N / 2), y: Math.floor(N / 2) };
  let bestScore = -9999;

  for (let attempt = 0; attempt < 300; attempt++) {
    const x = 2 + Math.floor(Math.random() * (N - 4));
    const y = 2 + Math.floor(Math.random() * (N - 4));
    const tile = state.map[y][x];

    if (tile.terrain === TERRAIN.WATER) continue;

    // Rule: In Southwest Mountains map, mountain terrain ONLY spawns Mordor and Dwarves
    const nearMountains = countAdjacentTerrain(x, y, TERRAIN.MOUNTAIN, 2) >= 2;
    if (isSWMountains) {
      if (!isMountainFaction && (tile.terrain === TERRAIN.MOUNTAIN || nearMountains)) {
        continue; // Non-mountain factions forbidden from spawning in mountain terrain
      }
    }

    // Minimum spacing between capitals
    const minDist = usedCoords.reduce((min, c) => Math.min(min, Math.hypot(c.x - x, c.y - y)), 999);
    // Beyond 6 realms the spacing shrinks with the extra crowd (the board also grows)
    if (minDist < Math.floor(N * 0.35 * (realms > 6 ? Math.sqrt(6 / realms) : 1))) continue;

    let score = minDist * 2;
    if (state.mapMode === 'archipelago') {
      // Each realm on its own island, big enough to grow on
      const isle = landmass(x, y);
      const size = landCache.ids.reduce((n, id) => n + (id === isle ? 1 : 0), 0);
      if (size < 12) continue;
      if (usedCoords.some(c => landmass(c.x, c.y) === isle)) continue;
    }
    if (isMountainFaction && nearMountains) score += 40;
    if (faction.id === 'mordor') {
      const waterCount = countAdjacentTerrain(x, y, TERRAIN.WATER, 4);
      score -= waterCount * 50; // Strongly avoid sea
    }

    if (score > bestScore) {
      bestScore = score;
      best = { x, y };
    }
  }
  if (bestScore === -9999) {
    // No tile met all the rules: take the land tile furthest from other capitals.
    for (let y = 1; y < N - 1; y++) {
      for (let x = 1; x < N - 1; x++) {
        if (state.map[y][x].terrain === TERRAIN.WATER) continue;
        const d = usedCoords.reduce((min, c) => Math.min(min, Math.hypot(c.x - x, c.y - y)), 999);
        if (d > bestScore) { bestScore = d; best = { x, y }; }
      }
    }
  }
  return best;
}

// Shattered Isles: sea channels (2 tiles wide, slightly wavy) cut the map into one
// region per realm, so every realm starts on its own island
function carveChannels(N, realms, seed) {
  // One region per realm: 2x1 up to 2 realms, 2x2, 3x2, then 4x3 for 7-10
  const cols = realms <= 4 ? 2 : realms <= 6 ? 3 : 4, rows = realms <= 2 ? 1 : realms <= 6 ? 2 : 3;
  const wet = (x, y) => {
    if (!inBounds(x, y) || getCityAt(x, y)) return;
    const t = state.map[y][x];
    t.terrain = TERRAIN.WATER; t.hasGold = false; t.hasVillage = false;
  };
  for (let i = 1; i < cols; i++) {
    const cx = Math.round((N * i) / cols);
    for (let y = 0; y < N; y++) { const x = cx + Math.round(Math.sin(y * 0.45 + seed) * 1.2); wet(x - 1, y); wet(x, y); }
  }
  for (let j = 1; j < rows; j++) {
    const cy = Math.round((N * j) / rows);
    for (let x = 0; x < N; x++) { const y = cy + Math.round(Math.sin(x * 0.45 + seed * 2) * 1.2); wet(x, y - 1); wet(x, y); }
  }
}

// Guarantees zero water tiles anywhere near Mordor's domain
function enforceLandlockedMordor(cx, cy, N) {
  const radius = 6;
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const nx = cx + dx, ny = cy + dy;
      if (inBounds(nx, ny)) {
        const tile = state.map[ny][nx];
        if (tile.terrain === TERRAIN.WATER) {
          tile.terrain = (Math.abs(dx) + Math.abs(dy) > 4) ? TERRAIN.MOUNTAIN : TERRAIN.ASHLAND;
        }
      }
    }
  }
}

function countAdjacentTerrain(x, y, terrainType, r) {
  let count = 0;
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      if (inBounds(x + dx, y + dy) && state.map[y + dy][x + dx].terrain === terrainType) {
        count++;
      }
    }
  }
  return count;
}

function inBounds(x, y) {
  return x >= 0 && y >= 0 && x < state.gridSize && y < state.gridSize;
}
