// ==========================================
// 4. UNITS, CITIES & TURN MECHANICS
// ==========================================
function spawnUnit(ownerId, typeKey, x, y) {
  const spec = UNIT_TYPES[typeKey];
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
  const cheap = state.players[playerId].faction.id === 'mordor' && (typeKey === 'warrior' || typeKey === 'knight');
  return UNIT_TYPES[typeKey].cost - (cheap ? 1 : 0);
}

// Things that happened to the player during the AI turns (shown in the turn summary)
const turnEvents = [];
function logEvent(iconName, text, tone = '') { turnEvents.push({ icon: iconName, text, tone }); }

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

function revealFog(playerId) {
  if (playerId !== 0) return;
  const revealRadius = 2;
  const sources = [...state.cities.filter(c => c.owner === 0), ...state.units.filter(u => u.owner === 0)];
  sources.forEach(s => {
    for (let dy = -revealRadius; dy <= revealRadius; dy++) {
      for (let dx = -revealRadius; dx <= revealRadius; dx++) {
        if (inBounds(s.x + dx, s.y + dy)) state.map[s.y + dy][s.x + dx].explored = true;
      }
    }
  });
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
  const t = state.map[unit.y][unit.x];
  const name = state.players[unit.owner].faction.name + (unit.owner === 0 ? ' Outpost' : ' Hold');
  t.hasVillage = false;
  state.cities.push({
    id: 'city_' + Math.random().toString(36).slice(2, 9),
    name, x: unit.x, y: unit.y, owner: unit.owner, level: 1, pop: 0, maxPop: 2, isCapital: false
  });
  claimTerritory(unit.owner, unit.x, unit.y);
  animateCapture(unit.x, unit.y, state.players[unit.owner].faction.color);
  unit.moved = true;
  unit.attacked = true;
  revealFog(0);
  return name;
}

function captureCity(unit, city) {
  const previous = city.owner;
  city.owner = unit.owner;
  claimTerritory(unit.owner, city.x, city.y);
  animateCapture(city.x, city.y, state.players[unit.owner].faction.color);
  unit.moved = true;
  unit.attacked = true;
  revealFog(0);
  if (previous === 0) {
    showToast(`${state.players[unit.owner].faction.name} captured ${city.name}!`, 'castle');
    logEvent('castle', `${state.players[unit.owner].faction.name} captured ${city.name}`, 'bad');
  }
  checkVictory();
}

function calculateIncome(playerId) {
  const playerCities = state.cities.filter(c => c.owner === playerId);
  let income = playerCities.reduce((sum, c) => sum + c.level + (c.isCapital ? 1 : 0) + (c.bonus || 0), 0);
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
  if (playerId === 0) return Math.max(2, income);
  return Math.max(1, income + difficulty(playerId).income);
}

// The game's difficulty, or a rival's own level when it has one (AI-vs-AI simulations)
function difficulty(pid) {
  const own = pid != null && state.players[pid] && state.players[pid].ai;
  return DIFFICULTY[own || (state.settings && state.settings.difficulty)] || DIFFICULTY.normal;
}

function updateHUD() {
  const human = state.players[0];
  const humanCities = state.cities.filter(c => c.owner === 0);
  document.getElementById('hud-faction').textContent = human.faction.name;
  const realm = document.getElementById('hud-realm');
  realm.style.setProperty('--realm', human.faction.color);
  realm.style.setProperty('--realm-dark', human.faction.dark);
  document.getElementById('hud-gold').textContent = human.gold;
  document.getElementById('hud-income').textContent = calculateIncome(0);
  document.getElementById('hud-turn').textContent = state.settings.mode === 'chronicle' ? `${state.turn}/${CHRONICLE_TURNS}` : state.turn;
  document.getElementById('hud-cities').textContent = humanCities.length;
  updateResearchDot();
  updateReadyCount();
  requestRender();
}

function selectTile(x, y) {
  if (!inBounds(x, y) || state.gameOver) return;
  const tile = state.map[y][x];
  if (!tile.explored) return;

  // Check if clicking a valid move or attack for currently selected unit
  if (state.selectedUnit && state.selectedUnit.owner === 0) {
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
  const unit = getUnitAt(x, y);
  state.selectedUnit = unit || null;
  state.validMoves = [];
  state.validAttacks = [];

  if (unit && unit.owner === 0) {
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
          if (flies) {
            // Flyers cross water, mountains and other units; they just can't land on a unit
            if (!occupied) result.push({ x: nx, y: ny });
            next.push({ x: nx, y: ny });
            continue;
          }
          if (state.map[ny][nx].terrain === TERRAIN.WATER || occupied) continue;
          result.push({ x: nx, y: ny });
          next.push({ x: nx, y: ny });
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
    .filter(e => e.owner !== unit.owner && chebyshev(e.x, e.y, unit.x, unit.y) <= unit.range)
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
  exploreRuins(unit);
  revealFog(unit.owner);
  if (unit.owner === 0) {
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

function attackDamage(attacker, defender) {
  return Math.max(1, Math.round((attacker.atk * (attacker.hp / attacker.maxHp)) * 2.4 - unitDefence(defender) * defenceBonus(defender) * 0.6));
}

// Counter-attack from a defender that survived (uses its remaining HP)
function counterDamage(defender, hpLeft = defender.hp) {
  return Math.max(1, Math.round((unitDefence(defender) * (hpLeft / defender.maxHp)) * 1.8));
}

// What an attack would do, without doing it (used by the AI and the attack preview)
function combatPreview(attacker, defender) {
  const dmg = attackDamage(attacker, defender);
  const left = defender.hp - dmg;
  const kills = left <= 0;
  const inReach = chebyshev(attacker.x, attacker.y, defender.x, defender.y) <= defender.range;
  // A shield bash shoves the target out of melee reach, so only ranged targets hit back
  const counter = !kills && inReach && (!hasSkill(attacker, 'bash') || defender.range > 1) ? counterDamage(defender, left) : 0;
  return { dmg, kills, counter, dies: attacker.hp - counter <= 0 };
}

function attackTile(attacker, tx, ty) {
  const defender = getUnitAt(tx, ty);
  if (!defender) return;

  if (attacker.owner === 0) state.players[defender.owner].provoked = true; // Easy rivals fight back once attacked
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
    burnt.forEach(() => creditKill(attacker));
    if (burnt.length) {
      state.units = state.units.filter(u => !burnt.includes(u));
      if (burnt.some(u => u.owner === 0) && attacker.owner !== 0) {
        showToast(`Dragon fire destroyed ${burnt.filter(u => u.owner === 0).length} of your units!`, 'fire');
        logEvent('fire', `Dragon fire destroyed ${burnt.filter(u => u.owner === 0).length} of your units`, 'bad');
      }
    }
  } else if (hasSkill(attacker, 'bash') && defender.hp > 0) {
    // Spartan shield bash: shove the target one tile back, or pin it for +1 damage
    const bx = tx + Math.sign(tx - attacker.x), by = ty + Math.sign(ty - attacker.y);
    const free = inBounds(bx, by) && !getUnitAt(bx, by) && (state.map[by][bx].terrain !== TERRAIN.WATER || hasSkill(defender, 'fly'));
    animateBash(attacker, tx, ty, dmgToDef + (free ? 0 : 1));
    if (free) {
      animateMove(defender, tx, ty);
      defender.x = bx; defender.y = by;
    } else {
      defender.hp -= 1;
    }
  } else {
    animateAttack(attacker, tx, ty, dmgToDef);
  }

  if (defender.hp <= 0) {
    state.units = state.units.filter(u => u.id !== defender.id);
    creditKill(attacker);
    if (attacker.range === 1) {
      animateMove(attacker, attacker.x, attacker.y);
      attacker.x = tx;
      attacker.y = ty;
      exploreRuins(attacker);
    }
    if (attacker.owner === 0) showToast(`Defeated enemy ${defender.name}!`);
    else if (defender.owner === 0) {
      showToast(`Your ${defender.name} was destroyed by ${state.players[attacker.owner].faction.name}!`);
      logEvent('skull', `Your ${defender.name} was destroyed by ${state.players[attacker.owner].faction.name}`, 'bad');
    }
  } else if (chebyshev(attacker.x, attacker.y, defender.x, defender.y) <= defender.range) {
    const dmgToAtk = counterDamage(defender);
    attacker.hp -= dmgToAtk;
    if (attacker.hp <= 0) {
      state.units = state.units.filter(u => u.id !== attacker.id);
      creditKill(defender);
      if (defender.owner === 0) logEvent('shield', `Your ${defender.name} held and destroyed an attacking ${attacker.name}`, 'good');
      if (state.selectedUnit === attacker) state.selectedUnit = null;
    }
  }

  revealFog(attacker.owner);
  if (attacker.owner === 0) {
    state.validMoves = [];
    state.validAttacks = [];
    renderSelectionPanel();
  }
}

function renderSelectionPanel() {
  requestRender();
  updateReadyCount();
  tutorialTick();
  const panel = document.getElementById('selection-panel');
  const badgeEl = document.getElementById('sel-badge');
  const titleEl = document.getElementById('sel-title');
  const coordsEl = document.getElementById('sel-coords');
  const descEl = document.getElementById('sel-desc');
  const actionsEl = document.getElementById('sel-actions');

  if (!state.selectedTile) {
    panel.style.display = 'none';
    return;
  }

  panel.style.display = 'flex';
  actionsEl.innerHTML = '';

  const t = state.selectedTile;
  const unit = getUnitAt(t.x, t.y);
  const city = getCityAt(t.x, t.y);
  coordsEl.textContent = `(${t.x}, ${t.y})`;

  const setBadge = (iconName, faction) => {
    badgeEl.innerHTML = icon(iconName);
    badgeEl.style.setProperty('--realm', faction ? faction.color : '#334155');
    badgeEl.style.setProperty('--realm-dark', faction ? faction.dark : '#e2e8f0');
  };
  const stat = (iconName, text) => `<span class="sel-stat">${icon(iconName)}${text}</span>`;

  const addButton = (iconName, label, cost, onClick, { gold = false, disabled = false, locked = false } = {}) => {
    const btn = document.createElement('button');
    btn.className = 'act-btn' + (gold ? ' gold' : '') + (locked ? ' locked' : '');
    btn.innerHTML = `${icon(iconName)}<span>${label}</span>${cost !== null ? `<span class="cost">${icon('gold')}${cost}</span>` : ''}`;
    btn.disabled = disabled;
    btn.onclick = () => {
      onClick();
      updateHUD();
      renderSelectionPanel();
      saveGame();
      if (state.gameOver) showGameOver();
    };
    actionsEl.appendChild(btn);
  };

  if (unit) {
    const faction = state.players[unit.owner].faction;
    setBadge(UNIT_ICON[unit.type], faction);
    titleEl.textContent = `${unit.name} · ${faction.name}`;
    const status = unit.owner === 0 ? (unit.moved && unit.attacked ? 'Done' : (unit.moved ? 'Moved' : 'Ready')) : '';
    descEl.innerHTML = stat('heart', `${unit.hp}/${unit.maxHp}`) + stat('warrior', unit.atk) + stat('shield', unitDefence(unit)) +
      stat('range', unit.range) + (unit.veteran ? stat('star', 'Veteran') : (unit.kills ? stat('skull', `${unit.kills}/${VETERAN_KILLS}`) : '')) + (status ? `<span class="sel-status ${status.toLowerCase()}">${status}</span>` : '');

    // Found a city on a village, or capture an enemy city. Like Polytopia,
    // the unit must start its turn on the tile (it can't move and capture together).
    if (unit.owner === 0 && !unit.moved && !unit.attacked) {
      if (t.hasVillage) {
        addButton('flag', 'Found City', null, () => { foundCity(unit); showToast('New City established!'); }, { gold: true });
      } else if (city && city.owner !== 0) {
        addButton('crown', 'Capture City', null, () => { const n = city.name; captureCity(unit, city); showToast(`Captured ${n}!`); }, { gold: true });
      }
    } else if (unit.owner === 0 && (t.hasVillage || (city && city.owner !== 0))) {
      descEl.innerHTML += '<div class="sel-hint">Capture available next turn</div>';
    }
  } else if (city) {
    const faction = state.players[city.owner].faction;
    setBadge(city.isCapital ? 'crown' : 'castle', faction);
    titleEl.textContent = city.name;
    descEl.innerHTML = `<span class="sel-stat">${faction.name}</span>` + stat('castle', `Level ${city.level}`) +
      stat('farm', `${city.pop}/${city.maxPop}`) + stat('gold', `+${city.level + (city.isCapital ? 1 : 0) + (city.bonus || 0)}/turn`) +
      (city.walls ? stat('shield', 'Walls') : '');

    if (city.owner === 0 && city.pendingRewards && city.pendingRewards.length) {
      descEl.innerHTML += `<div class="sel-hint">Level ${city.pendingRewards[0]} reward: choose one</div>`;
      rewardsFor(city.pendingRewards[0]).forEach(r => {
        addButton(r.icon, `${r.name} · ${r.text}`, null, () => { chooseCityReward(city, r.id); showToast(`${city.name}: ${r.name}!`, 'star'); revealFog(0); }, { gold: true });
      });
    } else if (city.owner === 0) {
      Object.keys(UNIT_TYPES).forEach(typeKey => {
        const spec = UNIT_TYPES[typeKey];
        const cost = unitCost(0, typeKey);
        if (!canTrain(0, typeKey)) {
          const tech = unitTech(typeKey);
          addButton('lock', `${spec.name} · ${TECHS[tech].name}`, null, () => openResearch(tech), { locked: true });
          return;
        }
        addButton(UNIT_ICON[typeKey], spec.name, cost, () => {
          state.players[0].gold -= cost;
          spawnUnit(0, typeKey, city.x, city.y);
          state.selectedUnit = getUnitAt(city.x, city.y);
          computeUnitActions(state.selectedUnit);
          showToast(`Trained ${spec.name}!`);
        }, { disabled: state.players[0].gold < cost || (typeKey === 'dragon' && dragonCount(0) >= DRAGON_CAP) });
      });
    }
  } else {
    const terrainLabel = t.terrain.charAt(0).toUpperCase() + t.terrain.slice(1);
    const terrainIcon = { water: 'water', forest: 'tree', mountain: 'mountain' }[t.terrain] || 'map';
    setBadge(t.ruins ? 'ruins' : t.hasVillage ? 'village' : (t.hasGold ? 'gold' : (t.farm ? 'farm' : terrainIcon)), t.owner !== null ? state.players[t.owner].faction : null);
    titleEl.textContent = `${terrainLabel}${t.hasGold ? ' · Gold Ore' : ''}${t.hasVillage ? ' · Village' : ''}${t.ruins ? ' · Ancient Ruins' : ''}`;
    descEl.textContent = t.ruins ? 'Move a unit here to explore. Ruins hold gold, lost knowledge, maps or recruits.' : t.hasGold
      ? 'Rich gold vein! Mine for +4 Gold & +2 City Pop.'
      : (t.terrain === TERRAIN.FOREST ? 'Dense woodland. Harvest for +1 City Pop.'
        : (t.hasVillage ? 'Move a unit here, then found a city next turn.'
          : (t.farm ? 'Farmland feeding your city.' : (t.terrain === TERRAIN.PLAINS ? 'Open plains. Build a Farm for +1 City Pop.' : 'Open realm territory.'))));

    // Harvest Gold Ore, Forest or a Plains Farm inside your borders
    const h = harvestOption(t, 0);
    const kind = harvestKind(t);
    if (t.owner === 0 && h) {
      addButton(h.icon, h.label, h.cost, () => { harvestTile(0, t); showToast(h.done); },
        { gold: true, disabled: state.players[0].gold < h.cost });
    } else if (t.owner === 0 && kind) {
      addButton('lock', `${kind.label} · needs ${TECHS[kind.tech].name}`, null, () => openResearch(kind.tech), {});
    }
  }
}

// What can be harvested on a tile (null if nothing). Shared by player and AI.
function harvestOption(t, pid) {
  if (getCityAt(t.x, t.y) || t.hasVillage || t.ruins) return null;
  const option = harvestKind(t);
  return option && hasTech(pid, option.tech) ? option : null;
}

// What the tile offers regardless of research (null if nothing)
function harvestKind(t) {
  if (getCityAt(t.x, t.y) || t.hasVillage || t.ruins) return null;
  if (t.hasGold) return { cost: 2, pop: 2, icon: 'pick', label: 'Mine Gold', done: 'Gold Ore mined!', tech: 'mining' };
  if (t.terrain === TERRAIN.FOREST) return { cost: 1, pop: 1, icon: 'axe', label: 'Harvest Timber', done: 'Timber harvested!', tech: 'forestry' };
  if (t.terrain === TERRAIN.PLAINS && !t.farm) return { cost: 2, pop: 1, icon: 'farm', label: 'Build Farm', done: 'Farm built!', tech: 'farming' };
  return null;
}

function harvestTile(playerId, t) {
  const h = harvestOption(t, playerId);
  const player = state.players[playerId];
  if (!h || player.gold < h.cost) return false;
  player.gold -= h.cost;
  if (t.hasGold) {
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
    if (city.owner === 0) showToast(`${city.name} reached level ${city.level}! Choose a reward.`, 'star');
    offerCityReward(city);
  }
}
