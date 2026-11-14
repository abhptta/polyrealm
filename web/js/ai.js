// ==========================================
// 5. END TURN, AI OPPONENTS & VICTORY
// ==========================================
function endTurn() {
  if (state.gameOver) return;
  turnEvents.length = 0;
  const goldBefore = state.players[0].gold;

  for (let pid = 1; pid < state.players.length; pid++) {
    if (state.players[pid].alive) runAITurn(pid);
    if (state.gameOver) break;
  }
  checkVictory();

  // Advance Turn & Collect Income
  state.turn += 1;
  checkChronicleEnd();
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
  else {
    showTurnBanner(state.turn);
    showTurnSummary(state.players[0].gold - goldBefore);
  }
}

// What happened since you pressed End Turn, plus what you can do now
function showTurnSummary(goldGained) {
  const items = [{ icon: 'gold', text: `+${goldGained} gold (now ${state.players[0].gold})`, tone: '' }, ...turnEvents];
  const ready = readyUnits().length;
  if (ready) items.push({ icon: 'next', text: `${ready} unit${ready > 1 ? 's' : ''} ready to act`, tone: '' });
  const affordable = Object.keys(TECHS).filter(id => techState(0, id) === 'available' && techCost(0, id) <= state.players[0].gold);
  if (affordable.length) items.push({ icon: 'research', text: `You can research ${TECHS[affordable[0]].name}${affordable.length > 1 ? ` and ${affordable.length - 1} more` : ''}`, tone: 'good' });
  document.getElementById('ts-title').textContent = `Turn ${state.turn}`;
  document.getElementById('ts-list').innerHTML = items.map(i => `<li class="${i.tone}">${icon(i.icon)}<span>${i.text}</span></li>`).join('');
  const el = document.getElementById('turn-summary');
  el.hidden = false;
  clearTimeout(el._timer);
  el._timer = setTimeout(hideTurnSummary, 6000);
}
function hideTurnSummary() { document.getElementById('turn-summary').hidden = true; }
document.getElementById('btn-ts-close').onclick = hideTurnSummary;
canvas.addEventListener('pointerdown', hideTurnSummary);

// Own units that can still move or attack this turn
function readyUnits() {
  return state.units.filter(u => u.owner === 0 && (!u.moved || (!u.attacked && getAttackTargets(u).length > 0)));
}

let nextUnitIndex = 0;
function selectNextUnit() {
  const list = readyUnits();
  if (!list.length) { showToast('All units have acted. End the turn when ready.', 'endTurn'); return; }
  const u = list[nextUnitIndex++ % list.length];
  hideTurnSummary();
  centerCameraOn(u.x, u.y);
  selectTile(u.x, u.y);
}
document.getElementById('btn-next-unit').onclick = selectNextUnit;

function updateReadyCount() {
  const n = state.map.length ? readyUnits().length : 0;
  const badge = document.getElementById('ready-count');
  badge.hidden = n === 0;
  badge.textContent = n;
  document.getElementById('btn-next-unit').setAttribute('aria-label', `Next unit that can act (${n} ready)`);
}

document.getElementById('btn-end-turn').onclick = endTurn;

function runAITurn(pid) {
  const player = state.players[pid];
  const myCities = state.cities.filter(c => c.owner === pid);
  const myUnitCount = state.units.filter(u => u.owner === pid).length;
  const D = difficulty();
  let unitBudget = Math.max(0, 2 + myCities.length * D.budget - myUnitCount);

  // Train units at empty cities (capped so the AI doesn't flood the map)
  myCities.forEach(city => {
    if (unitBudget <= 0 || getUnitAt(city.x, city.y)) return;
    const choice = aiPickUnit(pid, city);
    if (!choice) return;
    const cost = unitCost(pid, choice);
    if (player.gold >= cost) {
      player.gold -= cost;
      spawnUnit(pid, choice, city.x, city.y);
      unitBudget--;
    }
  });

  aiResearch(pid);

  // Spend spare gold growing cities: best harvest in our territory (gold ore first)
  if (player.gold >= 6) {
    let best = null;
    state.map.forEach(row => row.forEach(t => {
      const h = t.owner === pid && harvestOption(t, pid);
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
        if (state.map[y][x].hasVillage || state.map[y][x].ruins) targets.push({ x, y });
      }
    }
    state.cities.filter(c => c.owner !== pid && aiMayTarget(pid, c)).forEach(c => targets.push(c));
    state.units.filter(u => u.owner !== pid && aiMayTarget(pid, u)).forEach(u => targets.push(u));
    if (targets.length === 0) return;

    const dist = (a, b) => chebyshev(a.x, a.y, b.x, b.y);
    // Hard rivals treat the player's things as closer than they are (they hunt you)
    const score = t => dist(t, unit) - (D.huntHuman && t.owner === 0 ? 3 : 0);
    const goal = targets.reduce((best, t) => (score(t) < score(best) ? t : best));
    const options = getReachableTiles(unit);
    if (options.length === 0) return;
    const step = options.reduce((best, t) => (dist(t, goal) < dist(best, goal) ? t : best));
    if (dist(step, goal) < dist(unit, goal)) {
      moveUnit(unit, step.x, step.y);
      aiAttack(unit);
    }
  });
}

// Weighted pick among the units this realm has researched. Dragons come first
// when allowed; Spartans are favoured for cities with enemies nearby.
function aiPickUnit(pid, city) {
  const D = difficulty();
  const gold = state.players[pid].gold;
  if (canTrain(pid, 'dragon') && dragonCount(pid) < DRAGON_CAP && gold >= unitCost(pid, 'dragon')) return 'dragon';
  const threatened = state.units.some(u => u.owner !== pid && chebyshev(u.x, u.y, city.x, city.y) <= 3);
  const weights = {
    warrior: 3, archer: 2, rider: 2,
    knight: gold >= 5 ? D.knightChance * 6 : 0,
    spartan: threatened ? 4 : 1
  };
  const options = Object.keys(weights).filter(t => canTrain(pid, t) && gold >= unitCost(pid, t) && weights[t] > 0);
  if (!options.length) return null;
  let roll = Math.random() * options.reduce((s, t) => s + weights[t], 0);
  return options.find(t => (roll -= weights[t]) < 0) || options[0];
}

// Research one tech per turn from the difficulty's wish list, keeping a small reserve
function aiResearch(pid) {
  const p = state.players[pid];
  const id = difficulty().research.find(t => techState(pid, t) === 'available');
  if (id && p.gold - techCost(pid, id) >= 2) research(pid, id);
}

// Easy rivals stay calm early: they only go after the player near their own cities.
function aiMayTarget(pid, thing) {
  const D = difficulty();
  if (thing.owner !== 0 || state.turn > D.calmTurns || state.players[pid].provoked) return true;
  return state.cities.some(c => c.owner === pid && chebyshev(c.x, c.y, thing.x, thing.y) <= 2);
}

// Attack the weakest enemy in range. Returns true if it attacked.
function aiAttack(unit) {
  const targets = getAttackTargets(unit).map(t => getUnitAt(t.x, t.y)).filter(t => aiMayTarget(unit.owner, t));
  if (targets.length === 0) return false;
  // Prefer weak targets; dragons prefer targets standing in a crowd (fire splash)
  const crowd = t => state.units.filter(u => u.owner !== unit.owner && u !== t && chebyshev(u.x, u.y, t.x, t.y) === 1).length;
  const value = t => -t.hp + (hasSkill(unit, 'splash') ? crowd(t) * 4 : 0);
  const best = targets.reduce((a, b) => (value(b) > value(a) ? b : a));
  attackTile(unit, best.x, best.y);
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
      if (p.id !== 0) { showToast(`${p.faction.name} has been eliminated!`, 'skull'); logEvent('skull', `${p.faction.name} has been eliminated`, 'good'); }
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
