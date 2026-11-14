// ==========================================
// 5. END TURN, AI OPPONENTS & VICTORY
// ==========================================
function endTurn() {
  if (state.gameOver) return;

  for (let pid = 1; pid < state.players.length; pid++) {
    if (state.players[pid].alive) runAITurn(pid);
    if (state.gameOver) break;
  }
  checkVictory();

  // Advance Turn & Collect Income
  state.turn += 1;
  state.players.filter(p => p.alive).forEach(p => {
    p.gold += calculateIncome(p.id);
  });

  state.units.forEach(u => {
    // Heal units that rested (didn't move or fight) in friendly territory
    if (!u.moved && !u.attacked && state.map[u.y][u.x].owner === u.owner && u.hp < u.maxHp) {
      u.hp = Math.min(u.maxHp, u.hp + 2);
    }
    u.moved = false;
    u.attacked = false;
  });

  state.selectedUnit = null;
  state.selectedTile = null;
  state.validMoves = [];
  state.validAttacks = [];
  revealFog(0);
  updateHUD();
  renderSelectionPanel();
  saveGame();
  if (state.gameOver) showGameOver();
  else showTurnBanner(state.turn);
}

document.getElementById('btn-end-turn').onclick = endTurn;

function runAITurn(pid) {
  const player = state.players[pid];
  const myCities = state.cities.filter(c => c.owner === pid);
  const myUnitCount = state.units.filter(u => u.owner === pid).length;
  let unitBudget = Math.max(0, 2 + myCities.length * 2 - myUnitCount);

  // Train units at empty cities (capped so the AI doesn't flood the map)
  myCities.forEach(city => {
    if (unitBudget <= 0 || getUnitAt(city.x, city.y)) return;
    const roll = Math.random();
    const choice = player.gold >= 5 && roll < 0.4 ? 'knight' : (roll < 0.6 ? 'warrior' : (roll < 0.8 ? 'archer' : 'rider'));
    const cost = unitCost(pid, choice);
    if (player.gold >= cost) {
      player.gold -= cost;
      spawnUnit(pid, choice, city.x, city.y);
      unitBudget--;
    }
  });

  // Spend spare gold growing cities: best harvest in our territory (gold ore first)
  if (player.gold >= 6) {
    let best = null;
    state.map.forEach(row => row.forEach(t => {
      const h = t.owner === pid && harvestOption(t);
      if (h && (!best || h.pop > best.h.pop)) best = { t, h };
    }));
    if (best) harvestTile(pid, best.t);
  }

  state.units.filter(u => u.owner === pid).forEach(unit => {
    if (!state.units.includes(unit) || state.gameOver) return; // died earlier this turn

    // Capture village/city if the unit starts its turn on one
    if (state.map[unit.y][unit.x].hasVillage) { foundCity(unit); return; }
    const curCity = getCityAt(unit.x, unit.y);
    if (curCity && curCity.owner !== pid) { captureCity(unit, curCity); return; }

    if (aiAttack(unit)) return;

    // Move toward the nearest village, enemy city or enemy unit
    const targets = [];
    for (let y = 0; y < state.gridSize; y++) {
      for (let x = 0; x < state.gridSize; x++) {
        if (state.map[y][x].hasVillage) targets.push({ x, y });
      }
    }
    state.cities.filter(c => c.owner !== pid).forEach(c => targets.push(c));
    state.units.filter(u => u.owner !== pid).forEach(u => targets.push(u));
    if (targets.length === 0) return;

    const dist = (a, b) => chebyshev(a.x, a.y, b.x, b.y);
    const goal = targets.reduce((best, t) => (dist(t, unit) < dist(best, unit) ? t : best));
    const options = getReachableTiles(unit);
    if (options.length === 0) return;
    const step = options.reduce((best, t) => (dist(t, goal) < dist(best, goal) ? t : best));
    if (dist(step, goal) < dist(unit, goal)) {
      moveUnit(unit, step.x, step.y);
      aiAttack(unit);
    }
  });
}

// Attack the weakest enemy in range. Returns true if it attacked.
function aiAttack(unit) {
  const targets = getAttackTargets(unit).map(t => getUnitAt(t.x, t.y));
  if (targets.length === 0) return false;
  const weakest = targets.reduce((a, b) => (b.hp < a.hp ? b : a));
  attackTile(unit, weakest.x, weakest.y);
  return true;
}

// Realms with no cities are eliminated. Win when every rival is eliminated,
// lose when you have no cities left.
function checkVictory() {
  if (state.gameOver) return;
  state.players.forEach(p => {
    if (p.alive && !state.cities.some(c => c.owner === p.id)) {
      p.alive = false;
      state.units = state.units.filter(u => u.owner !== p.id);
      if (p.id !== 0) showToast(`${p.faction.name} has been eliminated!`, 'skull');
    }
  });
  if (!state.players[0].alive) state.gameOver = 'defeat';
  else if (state.players.every(p => p.id === 0 || !p.alive)) state.gameOver = 'victory';
  if (state.gameOver) {
    state.selectedUnit = null;
    state.validMoves = [];
    state.validAttacks = [];
  }
}
