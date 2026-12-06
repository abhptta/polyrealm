// ==========================================
// 4. UNITS, CITIES & TURN MECHANICS
// ==========================================
function spawnUnit(ownerId, typeKey, x, y) {
  const spec = UNIT_TYPES[typeKey];
  statBump(ownerId, 'trained');
  // Gondor bonus: sturdy infantry (+1 DEF on Warriors and Knights)
  const sturdy = state.players[ownerId].faction.id === 'gondor' && (typeKey === 'warrior' || typeKey === 'knight');
  state.units.push({
    id: 'u_' + Math.random().toString(36).slice(2, 9),
    owner: ownerId,
    type: typeKey,
    name: spec.name,
    x, y,
    hp: spec.hp,
    maxHp: spec.maxHp,
    atk: spec.atk + (typeKey === 'warrior' && hasTech(ownerId, 'bronzework') ? 1 : 0),
    def: spec.def + (sturdy ? 1 : 0),
    move: spec.move,
    range: spec.range,
    skills: spec.skills || [],
    moved: false,
    attacked: false
  });
}

// Mordor bonus: aggressive military output (Warriors and Knights cost 1 less)
function unitCost(playerId, typeKey) {
  const realm = state.players[playerId].faction.id;
  const cheap = (realm === 'mordor' && (typeKey === 'warrior' || typeKey === 'knight')) || (realm === 'elves' && typeKey === 'archer') || (realm === 'dwarves' && typeKey === 'spartan') || (realm === 'samurai' && typeKey === 'spearman');
  return UNIT_TYPES[typeKey].cost - (cheap ? 1 : 0);
}

// Things that happened to the player during the AI turns (shown in the turn summary)
// Each event belongs to one human player and waits until that player's next turn.
const turnEvents = [];
function logEvent(pid, iconName, text, tone = '') { if (isHuman(pid)) turnEvents.push({ pid, icon: iconName, text, tone }); }

const hasSkill = (unit, skill) => !!(unit.skills && unit.skills.includes(skill));
const dragonCount = pid => state.units.filter(u => u.owner === pid && u.type === 'dragon').length;

// Defence including the Spartan shield wall (+1 per adjacent friend, max +2)
function unitDefence(unit) {
  if (!hasSkill(unit, 'shieldwall')) return unit.def;
  const friends = state.units.filter(u => u !== unit && u.owner === unit.owner && chebyshev(u.x, u.y, unit.x, unit.y) === 1).length;
  return unit.def + Math.min(2, friends);
}

function getUnitAt(x, y) {
  return state.units.find(u => u.x === x && u.y === y);
}

function getCityAt(x, y) {
  return state.cities.find(c => c.x === x && c.y === y);
}

function chebyshev(ax, ay, bx, by) {
  return Math.max(Math.abs(ax - bx), Math.abs(ay - by));
}

// Fog is kept for the human whose turn it is (tile.explored); in pass-and-play each
// human's fog is swapped in at the handoff (see hotseat.js).
function revealFog(playerId) {
  if (playerId !== me()) return;
  // Everything you can see now stays explored (vision.js decides what is seen)
  const vis = visibleTiles(playerId), N = state.gridSize;
  for (let i = 0; i < vis.length; i++) if (vis[i]) state.map[(i / N) | 0][i % N].explored = true;
}

// Claim the 3x3 territory around a city for its owner (never another city's own tile)
function claimTerritory(ownerId, cx, cy, r = 1) {
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      const x = cx + dx, y = cy + dy;
      if (!inBounds(x, y)) continue;
      const other = getCityAt(x, y);
      if (other && other.owner !== ownerId) continue;
      state.map[y][x].owner = ownerId;
    }
  }
}

// Shared by the human and the AI so both follow the same rules
function foundCity(unit) {
  const tile = state.map[unit.y][unit.x];
  const name = t(isHuman(unit.owner) ? 'city.outpost' : 'city.hold', { name: state.players[unit.owner].faction.name });
  tile.hasVillage = false;
  state.cities.push({
    id: 'city_' + Math.random().toString(36).slice(2, 9),
    name, x: unit.x, y: unit.y, owner: unit.owner, level: 1, pop: 0, maxPop: 2, isCapital: false
  });
  claimTerritory(unit.owner, unit.x, unit.y);
  animateCapture(unit.x, unit.y, state.players[unit.owner].faction.color);
  unit.moved = true;
  unit.attacked = true;
  revealFog(me());
  return name;
}

function captureCity(unit, city) {
  const previous = city.owner;
  if (previous !== unit.owner) statBump(unit.owner, 'captured');
  city.owner = unit.owner;
  claimTerritory(unit.owner, city.x, city.y);
  animateCapture(city.x, city.y, state.players[unit.owner].faction.color);
  if (unit.owner === me() || previous === me()) sfx('capture');
  unit.moved = true;
  unit.attacked = true;
  revealFog(me());
  if (isHuman(previous) && previous !== unit.owner) {
    if (previous === me()) showToast(t('toast.capturedBy', { faction: state.players[unit.owner].faction.name, name: city.name }), 'castle');
    logEvent(previous, 'castle', t('event.captured', { faction: state.players[unit.owner].faction.name, name: city.name }), 'bad');
  }
  checkVictory();
}

// Siege: an enemy unit next to a city (or on it) stops that city's gold, unless
// the city has walls (the reward, or Masonry). The enemy is always inside the city's sight, so this never
// tells the owner anything the fog hides.
const enemyAtGates = city => state.units.some(u => u.owner !== city.owner && chebyshev(u.x, u.y, city.x, city.y) <= 1);
const walled = city => !!city.walls || hasTech(city.owner, 'masonry'); // a Walls reward, or Masonry for every city
const besieged = city => !walled(city) && enemyAtGates(city);
// Chinese Empire: the capital pays +2 more
const capitalBonus = city => (city.isCapital ? (state.players[city.owner].faction.id === 'chinese' ? 2 : 1) : 0);
const cityIncome = city => (besieged(city) ? 0 : city.level + capitalBonus(city) + (city.bonus || 0));

function calculateIncome(playerId) {
  const playerCities = state.cities.filter(c => c.owner === playerId);
  let income = playerCities.reduce((sum, c) => sum + cityIncome(c), 0);
  // Dwarves get +1 gold per controlled Gold Ore mountain
  if (state.players[playerId].faction.id === 'dwarves') {
    for (let y = 0; y < state.gridSize; y++) {
      for (let x = 0; x < state.gridSize; x++) {
        const t = state.map[y][x];
        if (t.owner === playerId && t.terrain === TERRAIN.MOUNTAIN && t.hasGold) {
          income += 1;
        }
      }
    }
  }
  if (isHuman(playerId)) return Math.max(2, income);
  return Math.max(1, income + difficulty(playerId).income);
}

// The game's difficulty, or a rival's own level when it has one (AI-vs-AI simulations)
function difficulty(pid) {
  const own = pid != null && state.players[pid] && state.players[pid].ai;
  return DIFFICULTY[own || (state.settings && state.settings.difficulty)] || DIFFICULTY.normal;
}

function updateHUD() {
  const human = state.players[me()];
  const humanCities = state.cities.filter(c => c.owner === me());
  document.getElementById('hud-faction').textContent = human.faction.name;
  const realm = document.getElementById('hud-realm');
  realm.style.setProperty('--realm', human.faction.color);
  realm.style.setProperty('--realm-dark', human.faction.dark);
  document.getElementById('hud-gold').textContent = human.gold;
  document.getElementById('hud-income').textContent = calculateIncome(me());
  document.getElementById('hud-turn').textContent = state.settings.mode === 'chronicle' ? `${state.turn}/${CHRONICLE_TURNS}` : state.turn;
  document.getElementById('hud-cities').textContent = humanCities.length;
  const crown = document.getElementById('hud-crown');
  crown.hidden = !state.crown;
  if (state.crown) {
    document.getElementById('hud-crown-text').textContent = crownText();
    crown.style.setProperty('--holder', state.crown.holder != null && crownActive() ? state.players[state.crown.holder].faction.color : 'transparent');
  }
  updateResearchDot();
  updateReadyCount();
  requestRender();
}

function selectTile(x, y) {
  if (!inBounds(x, y) || state.gameOver) return;
  const tile = state.map[y][x];
  if (!tile.explored) return;

  // Check if clicking a valid move or attack for currently selected unit
  if (state.selectedUnit && state.selectedUnit.owner === me()) {
    if (state.validMoves.some(m => m.x === x && m.y === y)) {
      moveUnit(state.selectedUnit, x, y);
      saveGame();
      return;
    }
    if (state.validAttacks.some(a => a.x === x && a.y === y)) {
      attackTile(state.selectedUnit, x, y);
      saveGame();
      return;
    }
  }

  state.selectedTile = tile;
  const unit = visibleUnitAt(me(), x, y);
  state.selectedUnit = unit || null;
  state.validMoves = [];
  state.validAttacks = [];

  if (unit && unit.owner === me()) {
    computeUnitActions(unit);
  }

  renderSelectionPanel();
}

// Tiles a unit can walk to this turn: step by step over land (8 directions),
// never through water or another unit, up to unit.move steps.
function getReachableTiles(unit) {
  if (unit.moved) return [];
  const flies = hasSkill(unit, 'fly');
  const seen = new Set([unit.y * state.gridSize + unit.x]);
  const result = [];
  let frontier = [{ x: unit.x, y: unit.y }];
  for (let step = 0; step < unit.move; step++) {
    const next = [];
    frontier.forEach(p => {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = p.x + dx, ny = p.y + dy;
          const key = ny * state.gridSize + nx;
          if (!inBounds(nx, ny) || seen.has(key)) continue;
          seen.add(key);
          const occupied = getUnitAt(nx, ny);
          if (state.map[ny][nx].ridge) continue; // impassable ridge (Great Wall): not even flyers cross
          if (flies) {
            // Flyers cross water, mountains and other units; they just can't land on a unit
            if (!occupied) result.push({ x: nx, y: ny });
            next.push({ x: nx, y: ny });
            continue;
          }
          if (occupied || !canStand(unit, nx, ny)) continue;
          result.push({ x: nx, y: ny });
          // Boarding at a harbour and stepping ashore both end the move there
          if (isWater(nx, ny) === isWater(p.x, p.y) || hasSkill(unit, 'naval')) next.push({ x: nx, y: ny });
        }
      }
    });
    frontier = next;
  }
  return result;
}

function getAttackTargets(unit) {
  if (unit.attacked) return [];
  return state.units
    .filter(e => e.owner !== unit.owner && chebyshev(e.x, e.y, unit.x, unit.y) <= unit.range && canSee(unit.owner, e.x, e.y))
    .map(e => ({ x: e.x, y: e.y }));
}

function computeUnitActions(unit) {
  state.validMoves = getReachableTiles(unit);
  state.validAttacks = getAttackTargets(unit);
}

function moveUnit(unit, nx, ny) {
  animateMove(unit, unit.x, unit.y);
  unit.x = nx;
  unit.y = ny;
  unit.moved = true;
  afterMove(unit); // board or leave a boat
  exploreRuins(unit);
  revealFog(unit.owner);
  if (unit.owner === me()) {
    computeUnitActions(unit);
    state.selectedTile = state.map[ny][nx];
    renderSelectionPanel();
  }
}

// Terrain and city defence multiplier for a unit standing where it stands
function defenceBonus(defender) {
  const defTile = state.map[defender.y][defender.x];
  let terrainBonus = defTile.terrain === TERRAIN.MOUNTAIN ? 1.5 : (defTile.terrain === TERRAIN.FOREST ? 1.25 : 1.0);
  // Elves bonus: woodland guardians defend forests as well as mountains
  if (defTile.terrain === TERRAIN.FOREST && (state.players[defender.owner].faction.id === 'elves' || hasTech(defender.owner, 'forestry'))) terrainBonus = 1.5;
  const defCity = getCityAt(defender.x, defender.y);
  // Gondor bonus: fortified cities
  if (defCity && defCity.owner === defender.owner && (state.players[defender.owner].faction.id === 'gondor' || hasTech(defender.owner, 'masonry') || defCity.walls)) {
    terrainBonus = Math.max(terrainBonus, 1.5);
  }
  return terrainBonus;
}

// Samurai: a blow struck at full health deals +1 damage
const realmStrikeBonus = a => (state.players[a.owner].faction.id === 'samurai' && a.hp === a.maxHp ? 1 : 0);

// Unit-type matchups: Spearmen brace against riders, knights and dragons;
// Axemen split shields
const braceVs = (unit, foe) => hasSkill(unit, 'brace') && (hasSkill(foe, 'mounted') || hasSkill(foe, 'fly'));
const cleaveVs = (unit, foe) => hasSkill(unit, 'cleave') && hasSkill(foe, 'shield');

function attackDamage(attacker, defender) {
  // Siege engines hit units holding a city 50% harder
  const siege = hasSkill(attacker, 'siege') && getCityAt(defender.x, defender.y) ? 1.5 : 1;
  const matchup = braceVs(attacker, defender) || cleaveVs(attacker, defender) ? 1.5 : 1;
  // Berserkers hit as hard when wounded; everyone else weakens with lost HP
  const vigour = hasSkill(attacker, 'rage') ? 1 : attacker.hp / attacker.maxHp;
  // An axe ignores the shield wall's bonus
  const def = hasSkill(attacker, 'cleave') ? defender.def : unitDefence(defender);
  return Math.max(1, Math.round(attacker.atk * vigour * 2.4 * siege * matchup - def * defenceBonus(defender) * 0.6) + realmStrikeBonus(attacker));
}

// Counter-attack from a defender that survived (uses its remaining HP)
function counterDamage(defender, hpLeft = defender.hp, attacker = null) {
  const matchup = attacker && braceVs(defender, attacker) ? 1.5 : 1;
  return Math.max(1, Math.round((unitDefence(defender) * (hpLeft / defender.maxHp)) * 1.8 * matchup));
}

// What an attack would do, without doing it (used by the AI and the attack preview)
function combatPreview(attacker, defender) {
  const dmg = attackDamage(attacker, defender);
  const left = defender.hp - dmg;
  const kills = left <= 0;
  const inReach = chebyshev(attacker.x, attacker.y, defender.x, defender.y) <= defender.range;
  // A shield bash shoves the target out of melee reach, so only ranged targets hit back
  const counter = !kills && inReach && (!hasSkill(attacker, 'bash') || defender.range > 1) ? counterDamage(defender, left, attacker) : 0;
  return { dmg, kills, counter, dies: attacker.hp - counter <= 0 };
}

function attackTile(attacker, tx, ty) {
  const defender = getUnitAt(tx, ty);
  if (!defender) return;

  const fightTiles = [{ x: attacker.x, y: attacker.y }, { x: tx, y: ty }]; // for battlefields (structures.js)
  if (isHuman(attacker.owner)) state.players[defender.owner].provoked = true; // Easy rivals fight back once attacked
  const dmgToDef = attackDamage(attacker, defender);
  defender.hp -= dmgToDef;
  attacker.attacked = true;
  attacker.moved = true;

  // Dragon fire breath: enemies next to the target take half damage (no counter-attack from them)
  if (hasSkill(attacker, 'splash')) {
    const splash = state.units.filter(u => u.owner !== attacker.owner && u !== defender && chebyshev(u.x, u.y, tx, ty) === 1);
    splash.forEach(u => { u.hp -= Math.max(1, Math.ceil(dmgToDef / 2)); });
    animateFireBreath(attacker, tx, ty, dmgToDef, splash.map(u => ({ x: u.x, y: u.y, dmg: Math.max(1, Math.ceil(dmgToDef / 2)) })));
    const burnt = splash.filter(u => u.hp <= 0);
    burnt.forEach(u => { creditKill(attacker); statBump(u.owner, 'lost'); });
    if (burnt.length) {
      state.units = state.units.filter(u => !burnt.includes(u));
      new Set(burnt.map(u => u.owner)).forEach(o => {
        const n = burnt.filter(u => u.owner === o).length;
        if (o === me()) showToast(t('toast.dragonFireYou', { n }), 'fire');
        logEvent(o, 'fire', t('event.dragonFireYou', { n }), 'bad');
      });
    }
  } else if (hasSkill(attacker, 'bash') && defender.hp > 0) {
    // Spartan shield bash: shove the target one tile back, or pin it for +1 damage
    const bx = tx + Math.sign(tx - attacker.x), by = ty + Math.sign(ty - attacker.y);
    const free = inBounds(bx, by) && !getUnitAt(bx, by) && canStand(defender, bx, by) && isWater(bx, by) === isWater(defender.x, defender.y);
    animateBash(attacker, tx, ty, dmgToDef + (free ? 0 : 1));
    if (free) {
      animateMove(defender, tx, ty);
      defender.x = bx; defender.y = by;
    } else {
      defender.hp -= 1;
    }
  } else if (hasSkill(attacker, 'siege')) {
    animateSiege(attacker, tx, ty, dmgToDef);
  } else {
    animateAttack(attacker, tx, ty, dmgToDef);
  }

  if (defender.hp <= 0) {
    state.units = state.units.filter(u => u.id !== defender.id);
    statBump(defender.owner, 'lost');
    creditKill(attacker);
    // Melee winners advance, but never between land and water
    if (attacker.range === 1 && isWater(tx, ty) === isWater(attacker.x, attacker.y)) {
      animateMove(attacker, attacker.x, attacker.y);
      attacker.x = tx;
      attacker.y = ty;
      exploreRuins(attacker);
    }
    if (attacker.owner === me()) showToast(t('toast.defeated', { name: unitName(defender) }));
    else if (defender.owner === me()) showToast(t('toast.lostUnit', { name: unitName(defender), faction: state.players[attacker.owner].faction.name }));
    logEvent(defender.owner, 'skull', t('event.lostUnit', { name: unitName(defender), faction: state.players[attacker.owner].faction.name }), 'bad');
  } else if (chebyshev(attacker.x, attacker.y, defender.x, defender.y) <= defender.range) {
    const dmgToAtk = counterDamage(defender, defender.hp, attacker);
    attacker.hp -= dmgToAtk;
    if (attacker.hp <= 0) {
      state.units = state.units.filter(u => u.id !== attacker.id);
      statBump(attacker.owner, 'lost');
      creditKill(defender);
      logEvent(defender.owner, 'shield', t('event.heldDestroyed', { defender: unitName(defender), attacker: unitName(attacker) }), 'good');
      if (state.selectedUnit === attacker) state.selectedUnit = null;
    }
  }

  battlefieldClash(fightTiles);
  revealFog(attacker.owner);
  if (attacker.owner === me()) {
    state.validMoves = [];
    state.validAttacks = [];
    renderSelectionPanel();
  }
}

// What can be harvested on a tile (null if nothing). Shared by player and AI.
function harvestOption(t, pid) {
  if (getCityAt(t.x, t.y) || t.hasVillage || t.ruins || t.cityRuin || t.ridge || t.battlefield) return null;
  const option = harvestKind(t);
  if (!option || !hasTech(pid, option.tech)) return null;
  // Indian Empire: fertile lands, every harvest 1 gold cheaper
  return state.players[pid].faction.id === 'indian' ? { ...option, cost: Math.max(1, option.cost - 1) } : option;
}

// What the tile offers regardless of research (null if nothing)
function harvestKind(tile) {
  if (getCityAt(tile.x, tile.y) || tile.hasVillage || tile.ruins || tile.cityRuin || tile.ridge || tile.battlefield) return null;
  if (tile.terrain === TERRAIN.WATER) {
    if (tile.fish) return { cost: 2, pop: 1, icon: 'fish', label: t('harvest.fish'), done: t('harvest.fishDone'), tech: 'seafaring' };
    if (!tile.harbour) return { cost: 5, pop: 1, icon: 'anchor', label: t('harvest.harbour'), done: t('harvest.harbourDone'), tech: 'seafaring', harbour: true };
    return null;
  }
  if (tile.hasGold) return { cost: 2, pop: 2, icon: 'pick', label: t('harvest.mine'), done: t('harvest.mineDone'), tech: 'mining' };
  if (tile.terrain === TERRAIN.FOREST) return { cost: 1, pop: 1, icon: 'axe', label: t('harvest.timber'), done: t('harvest.timberDone'), tech: 'forestry' };
  if (tile.terrain === TERRAIN.PLAINS && !tile.farm) return { cost: 2, pop: 1, icon: 'farm', label: t('harvest.farm'), done: t('harvest.farmDone'), tech: 'farming' };
  return null;
}

function harvestTile(playerId, t) {
  const h = harvestOption(t, playerId);
  const player = state.players[playerId];
  if (!h || player.gold < h.cost) return false;
  player.gold -= h.cost;
  if (t.terrain === TERRAIN.WATER) {
    if (t.fish) t.fish = false; else t.harbour = true;
  } else if (t.hasGold) {
    t.hasGold = false;
    player.gold += (player.faction.id === 'dwarves' ? 5 : 4);
  } else if (t.terrain === TERRAIN.FOREST) {
    t.terrain = TERRAIN.PLAINS;
  } else {
    t.farm = true;
  }
  const nearestCity = state.cities.filter(c => c.owner === playerId)
    .sort((a, b) => Math.hypot(a.x - t.x, a.y - t.y) - Math.hypot(b.x - t.x, b.y - t.y))[0];
  if (nearestCity) addCityPop(nearestCity, h.pop);
  return true;
}

function addCityPop(city, amount) {
  city.pop += amount;
  while (city.pop >= city.maxPop) {
    city.pop -= city.maxPop;
    city.level += 1;
    city.maxPop += 1;
    if (city.owner === me()) showToast(t('toast.levelUp', { name: city.name, level: city.level }), 'star');
    animateLevelUp(city);
    offerCityReward(city);
  }
}
