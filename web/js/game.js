// ==========================================
// 4. UNITS, CITIES & TURN MECHANICS
// ==========================================
function spawnUnit(ownerId, typeKey, x, y) {
  const spec = UNIT_TYPES[typeKey];
  state.units.push({
    id: 'u_' + Math.random().toString(36).substr(2, 7),
    owner: ownerId,
    type: typeKey,
    name: spec.name,
    icon: spec.icon,
    x, y,
    hp: spec.hp,
    maxHp: spec.maxHp,
    atk: spec.atk,
    def: spec.def,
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

function revealFog(playerId) {
  if (playerId !== 0) return;
  const revealRadius = 2;
  state.cities.filter(c => c.owner === 0).forEach(c => {
    for (let dy = -revealRadius; dy <= revealRadius; dy++) {
      for (let dx = -revealRadius; dx <= revealRadius; dx++) {
        if (inBounds(c.x + dx, c.y + dy)) state.map[c.y + dy][c.x + dx].explored = true;
      }
    }
  });
  state.units.filter(u => u.owner === 0).forEach(u => {
    for (let dy = -revealRadius; dy <= revealRadius; dy++) {
      for (let dx = -revealRadius; dx <= revealRadius; dx++) {
        if (inBounds(u.x + dx, u.y + dy)) state.map[u.y + dy][u.x + dx].explored = true;
      }
    }
  });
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
}

function selectTile(x, y) {
  if (!inBounds(x, y)) return;
  const tile = state.map[y][x];
  if (!tile.explored) return;

  // Check if clicking a valid move or attack for currently selected unit
  if (state.selectedUnit && state.selectedUnit.owner === 0) {
    const moveTarget = state.validMoves.find(m => m.x === x && m.y === y);
    if (moveTarget) {
      moveUnit(state.selectedUnit, x, y);
      return;
    }
    const atkTarget = state.validAttacks.find(a => a.x === x && a.y === y);
    if (atkTarget) {
      attackTile(state.selectedUnit, x, y);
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

function computeUnitActions(unit) {
  state.validMoves = [];
  state.validAttacks = [];

  if (!unit.moved) {
    const r = unit.move;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx === 0 && dy === 0) continue;
        if (Math.max(Math.abs(dx), Math.abs(dy)) > r) continue;
        const nx = unit.x + dx, ny = unit.y + dy;
        if (!inBounds(nx, ny)) continue;
        const t = state.map[ny][nx];
        if (t.terrain === TERRAIN.WATER) continue;
        if (!getUnitAt(nx, ny)) {
          state.validMoves.push({ x: nx, y: ny });
        }
      }
    }
  }

  if (!unit.attacked) {
    const rng = unit.range;
    for (let dy = -rng; dy <= rng; dy++) {
      for (let dx = -rng; dx <= rng; dx++) {
        if (dx === 0 && dy === 0) continue;
        if (Math.max(Math.abs(dx), Math.abs(dy)) > rng) continue;
        const nx = unit.x + dx, ny = unit.y + dy;
        if (!inBounds(nx, ny)) continue;
        const targetUnit = getUnitAt(nx, ny);
        if (targetUnit && targetUnit.owner !== unit.owner) {
          state.validAttacks.push({ x: nx, y: ny });
        }
      }
    }
  }
}

function moveUnit(unit, nx, ny) {
  unit.x = nx;
  unit.y = ny;
  unit.moved = true;
  revealFog(unit.owner);
  computeUnitActions(unit);
  state.selectedTile = state.map[ny][nx];
  renderSelectionPanel();
}

function attackTile(attacker, tx, ty) {
  const defender = getUnitAt(tx, ty);
  if (!defender) return;

  const defTile = state.map[ty][tx];
  const terrainBonus = defTile.terrain === TERRAIN.MOUNTAIN ? 1.5 : (defTile.terrain === TERRAIN.FOREST ? 1.25 : 1.0);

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
  } else if (Math.max(Math.abs(attacker.x - tx), Math.abs(attacker.y - ty)) <= defender.range) {
    const dmgToAtk = Math.max(1, Math.round((defender.def * (defender.hp / defender.maxHp)) * 1.8));
    attacker.hp -= dmgToAtk;
    if (attacker.hp <= 0) {
      state.units = state.units.filter(u => u.id !== attacker.id);
      state.selectedUnit = null;
    }
  }

  revealFog(attacker.owner);
  state.validMoves = [];
  state.validAttacks = [];
  renderSelectionPanel();
  checkVictory();
}

function renderSelectionPanel() {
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

  if (unit) {
    const ownerName = state.players[unit.owner].faction.name;
    titleEl.textContent = `${unit.icon} ${unit.name} (${ownerName})`;
    descEl.textContent = `HP: ${unit.hp}/${unit.maxHp} • ATK: ${unit.atk} • DEF: ${unit.def} • RNG: ${unit.range}`;

    // Capture Village or Enemy City if standing on it
    if (unit.owner === 0 && !unit.moved && !unit.attacked) {
      if (t.hasVillage) {
        const btn = document.createElement('button');
        btn.className = 'act-btn gold';
        btn.textContent = '🚩 Found City';
        btn.onclick = () => {
          t.hasVillage = false;
          t.owner = 0;
          state.cities.push({
            id: 'city_' + Date.now(),
            name: state.players[0].faction.name + ' Outpost',
            x: t.x, y: t.y, owner: 0, level: 1, pop: 0, maxPop: 2, isCapital: false
          });
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              if (inBounds(t.x + dx, t.y + dy)) state.map[t.y + dy][t.x + dx].owner = 0;
            }
          }
          unit.moved = true;
          unit.attacked = true;
          revealFog(0);
          updateHUD();
          renderSelectionPanel();
          showToast('New City established!');
        };
        actionsEl.appendChild(btn);
      } else if (city && city.owner !== 0) {
        const btn = document.createElement('button');
        btn.className = 'act-btn gold';
        btn.textContent = '👑 Capture City';
        btn.onclick = () => {
          city.owner = 0;
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              if (inBounds(t.x + dx, t.y + dy)) state.map[t.y + dy][t.x + dx].owner = 0;
            }
          }
          unit.moved = true;
          unit.attacked = true;
          revealFog(0);
          updateHUD();
          renderSelectionPanel();
          showToast(`Captured ${city.name}!`);
          checkVictory();
        };
        actionsEl.appendChild(btn);
      }
    }
  } else if (city) {
    const ownerName = state.players[city.owner].faction.name;
    titleEl.textContent = `🏰 ${city.name}`;
    descEl.textContent = `Owner: ${ownerName} • Level ${city.level} • Pop ${city.pop}/${city.maxPop}`;

    if (city.owner === 0 && !getUnitAt(city.x, city.y)) {
      ['warrior', 'archer', 'rider', 'knight'].forEach(typeKey => {
        const spec = UNIT_TYPES[typeKey];
        const btn = document.createElement('button');
        btn.className = 'act-btn';
        btn.textContent = `${spec.icon} ${spec.name} (${spec.cost}💰)`;
        btn.disabled = state.players[0].gold < spec.cost;
        btn.onclick = () => {
          state.players[0].gold -= spec.cost;
          spawnUnit(0, typeKey, city.x, city.y);
          updateHUD();
          selectTile(city.x, city.y);
          showToast(`Trained ${spec.name}!`);
        };
        actionsEl.appendChild(btn);
      });
    }
  } else {
    const terrainLabel = t.terrain.charAt(0).toUpperCase() + t.terrain.slice(1);
    titleEl.textContent = `${terrainLabel}${t.hasGold ? ' (Gold Ore ✨)' : ''}${t.hasVillage ? ' (Village 🏘️)' : ''}`;
    descEl.textContent = t.hasGold
      ? 'Rich gold vein! Harvest for +2 City Pop & +3 Gold.'
      : (t.terrain === TERRAIN.FOREST ? 'Dense woodland. Harvest for +1 City Pop.' : 'Open realm territory.');

    // Harvest Gold Ore or Forest inside player's borders
    if (t.owner === 0 && (t.hasGold || t.terrain === TERRAIN.FOREST)) {
      const cost = t.hasGold ? 2 : 1;
      const btn = document.createElement('button');
      btn.className = 'act-btn gold';
      btn.textContent = t.hasGold ? `⛏️ Mine Gold (${cost}💰)` : `🪓 Harvest Timber (${cost}💰)`;
      btn.disabled = state.players[0].gold < cost;
      btn.onclick = () => {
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
        updateHUD();
        renderSelectionPanel();
      };
      actionsEl.appendChild(btn);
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
