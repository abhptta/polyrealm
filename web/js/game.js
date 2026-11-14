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
    icon: spec.icon,
    x, y,
    hp: spec.hp,
    maxHp: spec.maxHp,
    atk: spec.atk,
    def: spec.def + (sturdy ? 1 : 0),
    move: spec.move,
    range: spec.range,
    moved: false,
    attacked: false
  });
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
function claimTerritory(ownerId, cx, cy) {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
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
  unit.moved = true;
  unit.attacked = true;
  revealFog(0);
  return name;
}

function captureCity(unit, city) {
  const previous = city.owner;
  city.owner = unit.owner;
  claimTerritory(unit.owner, city.x, city.y);
  unit.moved = true;
  unit.attacked = true;
  revealFog(0);
  if (previous === 0) showToast(`💥 ${state.players[unit.owner].faction.name} captured ${city.name}!`);
  checkVictory();
}

function calculateIncome(playerId) {
  const playerCities = state.cities.filter(c => c.owner === playerId);
  let income = playerCities.reduce((sum, c) => sum + c.level + (c.isCapital ? 1 : 0), 0);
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
  return Math.max(2, income);
}

function updateHUD() {
  const human = state.players[0];
  const humanCities = state.cities.filter(c => c.owner === 0);
  document.getElementById('hud-faction').textContent = `👑 ${human.faction.name}`;
  document.getElementById('hud-gold').textContent = human.gold;
  document.getElementById('hud-income').textContent = calculateIncome(0);
  document.getElementById('hud-turn').textContent = state.turn;
  document.getElementById('hud-cities').textContent = humanCities.length;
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
          if (state.map[ny][nx].terrain === TERRAIN.WATER || getUnitAt(nx, ny)) continue;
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
  unit.x = nx;
  unit.y = ny;
  unit.moved = true;
  revealFog(unit.owner);
  if (unit.owner === 0) {
    computeUnitActions(unit);
    state.selectedTile = state.map[ny][nx];
    renderSelectionPanel();
  }
}

function attackTile(attacker, tx, ty) {
  const defender = getUnitAt(tx, ty);
  if (!defender) return;

  const defTile = state.map[ty][tx];
  let terrainBonus = defTile.terrain === TERRAIN.MOUNTAIN ? 1.5 : (defTile.terrain === TERRAIN.FOREST ? 1.25 : 1.0);
  const defCity = getCityAt(tx, ty);
  // Gondor bonus: fortified cities
  if (defCity && defCity.owner === defender.owner && state.players[defender.owner].faction.id === 'gondor') {
    terrainBonus = Math.max(terrainBonus, 1.5);
  }

  const dmgToDef = Math.max(1, Math.round((attacker.atk * (attacker.hp / attacker.maxHp)) * 2.4 - defender.def * terrainBonus * 0.6));
  defender.hp -= dmgToDef;
  attacker.attacked = true;
  attacker.moved = true;

  if (defender.hp <= 0) {
    state.units = state.units.filter(u => u.id !== defender.id);
    if (attacker.range === 1) {
      attacker.x = tx;
      attacker.y = ty;
    }
    if (attacker.owner === 0) showToast(`Defeated enemy ${defender.name}!`);
    else if (defender.owner === 0) showToast(`Your ${defender.name} was destroyed by ${state.players[attacker.owner].faction.name}!`);
  } else if (chebyshev(attacker.x, attacker.y, tx, ty) <= defender.range) {
    const dmgToAtk = Math.max(1, Math.round((defender.def * (defender.hp / defender.maxHp)) * 1.8));
    attacker.hp -= dmgToAtk;
    if (attacker.hp <= 0) {
      state.units = state.units.filter(u => u.id !== attacker.id);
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
  const panel = document.getElementById('selection-panel');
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

  const addButton = (label, onClick, { gold = false, disabled = false } = {}) => {
    const btn = document.createElement('button');
    btn.className = 'act-btn' + (gold ? ' gold' : '');
    btn.textContent = label;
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
    const ownerName = state.players[unit.owner].faction.name;
    titleEl.textContent = `${unit.icon} ${unit.name} (${ownerName})`;
    const status = unit.owner === 0 ? (unit.moved && unit.attacked ? ' • Done' : (unit.moved ? ' • Moved' : ' • Ready')) : '';
    descEl.textContent = `HP: ${unit.hp}/${unit.maxHp} • ATK: ${unit.atk} • DEF: ${unit.def} • RNG: ${unit.range}${status}`;

    // Found a city on a village, or capture an enemy city. Like Polytopia,
    // the unit must start its turn on the tile (it can't move and capture together).
    if (unit.owner === 0 && !unit.moved && !unit.attacked) {
      if (t.hasVillage) {
        addButton('🚩 Found City', () => { foundCity(unit); showToast('New City established!'); }, { gold: true });
      } else if (city && city.owner !== 0) {
        addButton('👑 Capture City', () => { const n = city.name; captureCity(unit, city); showToast(`Captured ${n}!`); }, { gold: true });
      }
    } else if (unit.owner === 0 && (t.hasVillage || (city && city.owner !== 0))) {
      descEl.textContent += ' • Capture available next turn';
    }
  } else if (city) {
    const ownerName = state.players[city.owner].faction.name;
    titleEl.textContent = `🏰 ${city.name}`;
    descEl.textContent = `Owner: ${ownerName} • Level ${city.level} • Pop ${city.pop}/${city.maxPop} • +${city.level + (city.isCapital ? 1 : 0)}💰/turn`;

    if (city.owner === 0) {
      ['warrior', 'archer', 'rider', 'knight'].forEach(typeKey => {
        const spec = UNIT_TYPES[typeKey];
        addButton(`${spec.icon} ${spec.name} (${spec.cost}💰)`, () => {
          state.players[0].gold -= spec.cost;
          spawnUnit(0, typeKey, city.x, city.y);
          state.selectedUnit = getUnitAt(city.x, city.y);
          computeUnitActions(state.selectedUnit);
          showToast(`Trained ${spec.name}!`);
        }, { disabled: state.players[0].gold < spec.cost });
      });
    }
  } else {
    const terrainLabel = t.terrain.charAt(0).toUpperCase() + t.terrain.slice(1);
    titleEl.textContent = `${terrainLabel}${t.hasGold ? ' (Gold Ore ✨)' : ''}${t.hasVillage ? ' (Village 🏘️)' : ''}`;
    descEl.textContent = t.hasGold
      ? 'Rich gold vein! Mine for +4 Gold & +2 City Pop.'
      : (t.terrain === TERRAIN.FOREST ? 'Dense woodland. Harvest for +1 City Pop.' : (t.hasVillage ? 'Move a unit here, then found a city next turn.' : 'Open realm territory.'));

    // Harvest Gold Ore or Forest inside player's borders
    if (t.owner === 0 && (t.hasGold || t.terrain === TERRAIN.FOREST)) {
      const cost = t.hasGold ? 2 : 1;
      addButton(t.hasGold ? `⛏️ Mine Gold (${cost}💰)` : `🪓 Harvest Timber (${cost}💰)`, () => {
        state.players[0].gold -= cost;
        const nearestCity = state.cities.filter(c => c.owner === 0)
          .sort((a, b) => Math.hypot(a.x - t.x, a.y - t.y) - Math.hypot(b.x - t.x, b.y - t.y))[0];
        if (t.hasGold) {
          t.hasGold = false;
          state.players[0].gold += (state.players[0].faction.id === 'dwarves' ? 5 : 4);
          if (nearestCity) addCityPop(nearestCity, 2);
          showToast('Gold Ore mined!');
        } else {
          t.terrain = TERRAIN.PLAINS;
          if (nearestCity) addCityPop(nearestCity, 1);
          showToast('Timber harvested!');
        }
      }, { gold: true, disabled: state.players[0].gold < cost });
    }
  }
}

function addCityPop(city, amount) {
  city.pop += amount;
  while (city.pop >= city.maxPop) {
    city.pop -= city.maxPop;
    city.level += 1;
    city.maxPop += 1;
    showToast(`${city.name} upgraded to Level ${city.level}!`);
  }
}
