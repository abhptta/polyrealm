// ==========================================
// 5. END TURN & AI OPPONENTS
// ==========================================
document.getElementById('btn-end-turn').onclick = () => {
  // AI Turns
  for (let pid = 1; pid < state.players.length; pid++) {
    runAITurn(pid);
  }

  // Advance Turn & Collect Income
  state.turn += 1;
  state.players.forEach(p => {
    p.gold += calculateIncome(p.id);
  });

  state.units.forEach(u => {
    u.moved = false;
    u.attacked = false;
    // Heal stationary units in friendly territory
    if (state.map[u.y][u.x].owner === u.owner && u.hp < u.maxHp) {
      u.hp = Math.min(u.maxHp, u.hp + 2);
    }
  });

  state.selectedUnit = null;
  state.validMoves = [];
  state.validAttacks = [];
  revealFog(0);
  updateHUD();
  renderSelectionPanel();
  showToast(`Turn ${state.turn}`);
};

function runAITurn(pid) {
  const player = state.players[pid];
  const myCities = state.cities.filter(c => c.owner === pid);
  if (myCities.length === 0) return;

  // Train units at empty AI cities
  myCities.forEach(city => {
    if (!getUnitAt(city.x, city.y) && player.gold >= 3) {
      const choice = player.gold >= 5 ? 'knight' : (Math.random() < 0.5 ? 'warrior' : 'rider');
      const spec = UNIT_TYPES[choice];
      if (player.gold >= spec.cost) {
        player.gold -= spec.cost;
        spawnUnit(pid, choice, city.x, city.y);
      }
    }
  });

  // Move & Attack with AI units
  const myUnits = state.units.filter(u => u.owner === pid);
  myUnits.forEach(unit => {
    // Capture village/city if standing on one
    const curTile = state.map[unit.y][unit.x];
    if (curTile.hasVillage) {
      curTile.hasVillage = false;
      curTile.owner = pid;
      state.cities.push({
        id: 'city_ai_' + Math.random(),
        name: player.faction.name + ' Hold',
        x: unit.x, y: unit.y, owner: pid, level: 1, pop: 0, maxPop: 2, isCapital: false
      });
      return;
    }
    const curCity = getCityAt(unit.x, unit.y);
    if (curCity && curCity.owner !== pid) {
      curCity.owner = pid;
      return;
    }

    // Check attack target in range
    const enemies = state.units.filter(e => e.owner !== pid && Math.max(Math.abs(e.x - unit.x), Math.abs(e.y - unit.y)) <= unit.range);
    if (enemies.length > 0) {
      attackTile(unit, enemies[0].x, enemies[0].y);
      return;
    }

    // Move toward nearest village, enemy city, or enemy unit
    let targets = [];
    for (let y = 0; y < state.gridSize; y++) {
      for (let x = 0; x < state.gridSize; x++) {
        if (state.map[y][x].hasVillage) targets.push({ x, y });
      }
    }
    state.cities.filter(c => c.owner !== pid).forEach(c => targets.push({ x: c.x, y: c.y }));
    state.units.filter(u => u.owner !== pid).forEach(u => targets.push({ x: u.x, y: u.y }));

    if (targets.length > 0) {
      targets.sort((a, b) => Math.hypot(a.x - unit.x, a.y - unit.y) - Math.hypot(b.x - unit.x, b.y - unit.y));
      const goal = targets[0];
      const stepX = unit.x + Math.sign(goal.x - unit.x);
      const stepY = unit.y + Math.sign(goal.y - unit.y);
      if (inBounds(stepX, stepY) && state.map[stepY][stepX].terrain !== TERRAIN.WATER && !getUnitAt(stepX, stepY)) {
        unit.x = stepX;
        unit.y = stepY;
      }
    }
  });
}

function checkVictory() {
  const humanCities = state.cities.filter(c => c.owner === 0);
  const enemyCities = state.cities.filter(c => c.owner !== 0);
  if (enemyCities.length === 0) {
    showToast(`🏆 Victory! ${state.players[0].faction.name} rules the realm!`);
  } else if (humanCities.length === 0) {
    showToast(`💀 Defeat! Your cities have fallen.`);
  }
}
