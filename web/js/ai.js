// ==========================================
// 5. END TURN, AI OPPONENTS & VICTORY
// ==========================================
// The current human ends their turn. Every realm after them plays (the AI acts at
// once) until the next human is reached; passing the last realm starts a new round.
function endTurn() {
  if (state.gameOver) return;
  const cur = me();
  // Events from this player's own turn were seen live; drop them
  for (let i = turnEvents.length - 1; i >= 0; i--) if (turnEvents[i].pid === cur) turnEvents.splice(i, 1);
  state.players[cur].goldMark = state.players[cur].gold;
  checkAchievements();

  let pid = cur + 1;
  for (;;) {
    if (pid >= state.players.length) {
      checkVictory();
      if (state.gameOver) break;
      finishRound();
      if (state.gameOver) break;
      pid = 0;
    }
    const p = state.players[pid];
    if (p.alive && p.isHuman) break;
    if (p.alive) runAITurn(pid);
    if (state.gameOver) break;
    pid++;
  }
  checkVictory();

  state.selectedUnit = null;
  state.selectedTile = null;
  state.validMoves = [];
  state.validAttacks = [];
  if (!state.gameOver && pid !== cur) beginHandoff(pid); // pass-and-play: hide the board first
  revealFog(me());
  updateHUD();
  renderSelectionPanel();
  saveGame();
  if (state.gameOver) showGameOver();
  else if (!state.handoff) startPlayerTurn();
}

// Banner + summary for the player whose turn it now is
function startPlayerTurn() {
  const p = state.players[me()];
  showTurnBanner(state.turn);
  showTurnSummary(p.goldMark == null ? 0 : p.gold - p.goldMark);
}

// End of a round: next turn number, income for every realm, resting units heal
function finishRound() {
  recordScores();
  state.turn += 1;
  checkChronicleEnd();
  updateCrown();
  state.players.filter(p => p.alive).forEach(p => {
    p.gold += calculateIncome(p.id);
    state.cities.filter(c => c.owner === p.id && besieged(c)).forEach(c => logEvent(p.id, 'castle', t('event.siege', { name: c.name }), 'bad'));
  });
  state.units.forEach(u => {
    // Heal units that rested (didn't move or fight) in friendly territory
    if (!u.moved && !u.attacked && state.map[u.y][u.x].owner === u.owner && u.hp < u.maxHp) {
      u.hp = Math.min(u.maxHp, u.hp + (state.players[u.owner].faction.id === 'knights' ? 3 : 2)); // Knights of Elysium heal faster
    }
    u.moved = false;
    u.attacked = false;
  });
}

// What happened since you pressed End Turn, plus what you can do now
function showTurnSummary(goldGained) {
  const pid = me();
  const mine = turnEvents.filter(e => e.pid === pid);
  for (let i = turnEvents.length - 1; i >= 0; i--) if (turnEvents[i].pid === pid) turnEvents.splice(i, 1);
  const items = [{ icon: 'gold', text: t('ts.goldNow', { gained: goldGained, now: state.players[pid].gold }), tone: '' }, ...mine];
  const ready = readyUnits().length;
  if (ready) items.push({ icon: 'next', text: ready === 1 ? t('ts.readyOne') : t('ts.readyMany', { n: ready }), tone: '' });
  const affordable = Object.keys(TECHS).filter(id => techState(pid, id) === 'available' && techCost(pid, id) <= state.players[pid].gold);
  if (affordable.length) {
    const first = techName(affordable[0]);
    items.push({ icon: 'research', text: affordable.length > 1 ? t('ts.canResearchMore', { name: first, n: affordable.length - 1 }) : t('ts.canResearch', { name: first }), tone: 'good' });
  }
  document.getElementById('ts-title').textContent = hotseat() ? t('ts.turnHotseat', { n: state.turn, name: state.players[pid].faction.name }) : t('ts.turn', { n: state.turn });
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
  return state.units.filter(u => u.owner === me() && (!u.moved || (!u.attacked && getAttackTargets(u).length > 0)));
}

let nextUnitIndex = 0;
function selectNextUnit() {
  const list = readyUnits();
  if (!list.length) { showToast(t('toast.allActed'), 'endTurn'); return; }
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
  let myCities = state.cities.filter(c => c.owner === pid);
  const myUnitCount = state.units.filter(u => u.owner === pid).length;
  const D = difficulty(pid);
  aiLook(pid);
  // Extreme: a one-off head start in gold on the realm's first turn
  if (D.startGold && !player.startBonus) { player.gold += D.startGold; player.startBonus = true; }
  // A ruined city is the best buy there is (a level 3 city for a few gold): revive before spending
  state.units.filter(u => u.owner === pid && canReviveCity(u)).forEach(u => { if (canReviveCity(u)) reviveCity(u); });
  myCities = state.cities.filter(c => c.owner === pid);
  let unitBudget = Math.max(0, Math.min(2 + myCities.length * D.budget, unitCap(pid)) - myUnitCount);

  // Train units at empty cities (capped so the AI doesn't flood the map)
  myCities.forEach(city => {
    if (unitBudget <= 0 || getUnitAt(city.x, city.y)) return;
    const choice = aiPickUnit(pid, city);
    if (!choice) return;
    const cost = unitCost(pid, choice);
    const at = choice === 'warship' ? harbourFor(city) : city;
    if (at && player.gold >= cost) {
      player.gold -= cost;
      spawnUnit(pid, choice, at.x, at.y);
      unitBudget--;
    }
  });

  for (let r = 0; r < (D.researchPerTurn || 1); r++) aiResearch(pid);
  if (aiWantsSea(pid)) aiBuildHarbour(pid);

  // Spend spare gold growing cities: best harvest in our territory (gold ore first)
  if (player.gold >= (D.growGold || 6)) {
    let best = null;
    state.map.forEach(row => row.forEach(t => {
      const h = t.owner === pid && harvestOption(t, pid);
      if (h && h.harbour) return; // harbours are built on purpose (aiBuildHarbour), not as growth
      if (h && (!best || h.pop > best.h.pop)) best = { t, h };
    }));
    if (best) harvestTile(pid, best.t);
  }

  // Ranged units act first so melee units can finish off what they weakened
  const mine = state.units.filter(u => u.owner === pid).sort((a, b) => (D.focus && D.focusSort !== false ? b.range - a.range : 0));
  const guarded = new Set(); // cities that already got a defender this turn
  // Scouts: the fastest one or two units explore while unseen land is left
  const claimed = [];
  const scouts = new Set(aiFrontier(pid, myCities[0] || mine[0] || { x: 0, y: 0 })
    ? [...mine].filter(u => !hasSkill(u, 'siege') && !afloat(u)).sort((a, b) => b.move - a.move || a.id.localeCompare(b.id)).slice(0, D.scouts + (myCities.length >= 3 ? 1 : 0))
    : []);
  mine.forEach(unit => {
    if (!state.units.includes(unit) || state.gameOver) return; // died earlier this turn
    aiLook(pid); // what this realm can see right now (other units may have moved)

    // Capture village/city if the unit starts its turn on one
    if (canReviveCity(unit)) { reviveCity(unit); return; }
    if (state.map[unit.y][unit.x].hasVillage) { foundCity(unit); return; }
    const curCity = getCityAt(unit.x, unit.y);
    if (curCity && curCity.owner !== pid) { captureCity(unit, curCity); return; }

    // Dominion: a unit on the crown ground holds it (it may still shoot or strike from there)
    if (state.crown && state.turn >= DOMINION.opens - 4 && onCrown(unit.x, unit.y)) { aiAttack(unit); return; }
    if (aiAttack(unit)) return;
    if (D.retreat && aiRetreat(unit)) return;
    if (D.defend && aiDefend(unit, guarded)) return;

    // Scouts explore, unless an enemy or a village or ruin is within 2 tiles (take that first)
    const nearbyPrize = () => { for (let y = unit.y - 2; y <= unit.y + 2; y++) for (let x = unit.x - 2; x <= unit.x + 2; x++) if (inBounds(x, y) && (state.map[y][x].hasVillage || state.map[y][x].ruins || state.map[y][x].cityRuin)) return true; return false; };
    // Dominion: close to the waking Crown Stone, scouting gives way to the crown
    const crownCall = state.crown && state.turn >= DOMINION.opens - 4 && state.crown.tiles.some(t => chebyshev(t.x, t.y, unit.x, unit.y) <= 10);
    if (scouts.has(unit) && !crownCall && !enemiesOf(pid).some(e => chebyshev(e.x, e.y, unit.x, unit.y) <= 2) && !nearbyPrize()) {
      const spot = aiFrontier(pid, unit, claimed);
      if (spot) { claimed.push(spot); aiMoveToward(unit, spot); return; }
    }

    // Move toward the nearest known village or ruin, known enemy city or visible
    // enemy unit; with nothing known, explore toward the nearest unseen land
    const targets = [];
    for (let y = 0; y < state.gridSize; y++) {
      for (let x = 0; x < state.gridSize; x++) {
        if ((state.map[y][x].hasVillage || state.map[y][x].ruins || state.map[y][x].cityRuin) && aiKnows(pid, x, y)) targets.push({ x, y, prize: state.map[y][x].cityRuin ? 3 : 0 });
      }
    }
    state.cities.filter(c => c.owner !== pid && aiKnows(pid, c.x, c.y) && aiMayTarget(pid, c)).forEach(c => targets.push(c));
    enemiesOf(pid).filter(u => aiMayTarget(pid, u)).forEach(u => targets.push(u));
    // Dominion: the crown ground is a goal for everyone (its place is announced), more so
    // the longer a rival has held it; a rival standing on it is the unit to strike
    if (state.crown && state.turn >= DOMINION.opens - 4) {
      const c = state.crown, urgency = c.holder != null && c.holder !== pid ? c.held * 2 : 0;
      c.tiles.forEach(t => {
        const u = getUnitAt(t.x, t.y);
        if (!u) targets.push({ x: t.x, y: t.y, prize: 5 + urgency });
        else if (u.owner !== pid) targets.push({ x: t.x, y: t.y, owner: u.owner, prize: 5 + urgency });
      });
    }
    if (targets.length === 0) {
      const frontier = aiFrontier(pid, unit, claimed);
      if (!frontier) return;
      claimed.push(frontier);
      targets.push(frontier);
    }

    const dist = (a, b) => chebyshev(a.x, a.y, b.x, b.y);
    // Hard rivals treat the player's things as closer than they are (they hunt you).
    // Goals across the sea count as farther: they need a boat.
    // A ruined city (a ready-made level 3 city) is worth a detour
    const score = t => dist(t, unit) - (t.prize || 0) - (D.huntHuman && isHuman(t.owner) ? 3 : 0) + (needsSea(unit, t) ? 8 : 0) + tieBreak(t.x, t.y) * 0.4;
    const goal = targets.reduce((best, t) => (score(t) < score(best) ? t : best));
    if (D.escort && hasSkill(unit, 'siege') && aiEscortedStep(unit, goal)) return;
    if (D.gather && !scouts.has(unit) && aiHoldForGroup(unit, goal)) return;
    aiMoveToward(unit, goal);
  });
}

// Gather before attacking: a unit closing on an enemy city it sees held by two or
// more defenders waits one turn 3-4 tiles out, unless friends near it already
// outnumber them, so the attack arrives together. Lightly held cities are rushed
// (longer waits lost games in the simulator: tempo matters more than mass).
const GATHER_MAX_WAIT = 1;
function aiHoldForGroup(unit, goal) {
  const city = state.cities.find(c => c.owner !== unit.owner && chebyshev(c.x, c.y, goal.x, goal.y) <= 1);
  if (!city || afloat(unit)) return false;
  const d = chebyshev(unit.x, unit.y, city.x, city.y);
  if (d > 4 || d <= 2) { unit.waited = 0; return false; }
  const defenders = enemiesOf(unit.owner).filter(e => chebyshev(e.x, e.y, city.x, city.y) <= 1).length;
  if (defenders < 2) { unit.waited = 0; return false; }
  const friends = state.units.filter(u => u !== unit && u.owner === unit.owner && !afloat(u) && chebyshev(u.x, u.y, unit.x, unit.y) <= 2).length;
  if (friends + 1 > defenders) { unit.waited = 0; return false; }
  unit.waited = (unit.waited || 0) + 1;
  return unit.waited <= GATHER_MAX_WAIT;
}

// Escort: a catapult only moves to tiles next to a friendly fighter (which also
// spots targets for its long range); without one in reach it walks to the nearest.
function aiEscortedStep(unit, goal) {
  const guards = state.units.filter(u => u.owner === unit.owner && u !== unit && !hasSkill(u, 'siege') && !afloat(u));
  if (!guards.length) return false;
  const d = t => chebyshev(t.x, t.y, goal.x, goal.y);
  const covered = getReachableTiles(unit).filter(t => !isWater(t.x, t.y) && guards.some(g => chebyshev(g.x, g.y, t.x, t.y) === 1));
  const guardedNow = guards.some(g => chebyshev(g.x, g.y, unit.x, unit.y) === 1);
  if (covered.length) {
    const dt = t => d(t) + tieBreak(t.x, t.y) * 0.5;
    const best = covered.reduce((a, b) => (dt(b) < dt(a) ? b : a));
    if (d(best) < d(unit) || !guardedNow) { moveUnit(unit, best.x, best.y); aiAttack(unit); }
    return true;
  }
  if (guardedNow) return true; // stay with the guard rather than walk out alone
  const near = guards.reduce((a, b) => (chebyshev(b.x, b.y, unit.x, unit.y) < chebyshev(a.x, a.y, unit.x, unit.y) ? b : a));
  aiStepToward(unit, near);
  return true;
}

// Toward a goal by land, or by sea when it lies across the water
function aiMoveToward(unit, goal) {
  if (hasSkill(unit, 'naval') || unit.land || needsSea(unit, goal)) {
    if (aiNavalStep(unit, goal)) return true;
  }
  return aiStepToward(unit, goal);
}

// Does this realm want boats? Yes when its own land is fully explored, or a
// known enemy city or village lies on another landmass than all its cities.
function aiWantsSea(pid) {
  const homes = new Set(state.cities.filter(c => c.owner === pid).map(c => landmass(c.x, c.y)));
  if (!homes.size) return false;
  const across = t => !homes.has(landmass(t.x, t.y));
  if (state.cities.some(c => c.owner !== pid && aiKnows(pid, c.x, c.y) && across(c))) return true;
  const f = aiFrontier(pid, state.cities.find(c => c.owner === pid));
  return !!f && across(f);
}

// One move toward a spot, then attack if something is in range
function aiStepToward(unit, goal, board = false) {
  // Land units only board a boat on purpose (aiNavalStep), never by wandering onto a harbour
  const options = getReachableTiles(unit).filter(t => board || afloat(unit) || hasSkill(unit, 'fly') || !isWater(t.x, t.y));
  if (!options.length) return false;
  // Where an impassable ridge stands, walk the real road (through the pass), not the straight line
  const road = mapHasRidge() ? landRoute(goal) : null, N = state.gridSize;
  const dist = road ? t => road[t.y * N + t.x] : t => chebyshev(t.x, t.y, goal.x, goal.y);
  // Ties go to battlefield mud for a unit not yet a Veteran
  const mud = t => (!unit.veteran && state.map[t.y][t.x].battlefield ? 0.5 : 0);
  const key = t => dist(t) - mud(t) + tieBreak(t.x, t.y) * 0.2;
  const step = options.reduce((best, t) => (key(t) < key(best) ? t : best));
  if (dist(step) >= dist(unit)) return false;
  moveUnit(unit, step.x, step.y);
  aiAttack(unit);
  return true;
}

// Enemy units this realm can see right now (the AI never peeks through the fog)
const enemiesOf = pid => state.units.filter(u => u.owner !== pid && canSee(pid, u.x, u.y));

// A badly hurt unit (40% HP or less) with nothing to finish off pulls back into
// its own land, away from enemies, and rests there to heal (+2 HP a turn).
function aiRetreat(unit) {
  if (unit.hp > unit.maxHp * (difficulty(unit.owner).retreatAt || 0.4)) return false;
  const foes = enemiesOf(unit.owner);
  const nearestFoe = (x, y) => foes.reduce((m, e) => Math.min(m, chebyshev(e.x, e.y, x, y)), 99);
  if (nearestFoe(unit.x, unit.y) > 3) return false; // no danger nearby: keep going
  const home = t => state.map[t.y][t.x].owner === unit.owner;
  if (home(unit) && nearestFoe(unit.x, unit.y) > 1) return true; // already safe: stay and heal
  const options = getReachableTiles(unit);
  if (!options.length) return false;
  const myCities = state.cities.filter(c => c.owner === unit.owner);
  const homeDist = t => myCities.reduce((m, c) => Math.min(m, chebyshev(c.x, c.y, t.x, t.y)), 99);
  const safety = t => (home(t) ? 10 : 0) + Math.min(nearestFoe(t.x, t.y), 5) - homeDist(t) / 2 + (getCityAt(t.x, t.y) && getCityAt(t.x, t.y).owner === unit.owner ? 3 : 0);
  const safe = t => safety(t) - tieBreak(t.x, t.y) * 0.1;
  const best = options.reduce((a, b) => (safe(b) > safe(a) ? b : a));
  if (safety(best) <= safety(unit)) return false;
  moveUnit(unit, best.x, best.y);
  return true;
}

// If an enemy could reach one of our cities next turn and nobody is standing in
// it, the nearest free unit (within 2 tiles) goes to stand in the city.
function aiDefend(unit, guarded) {
  const pid = unit.owner;
  const threatened = state.cities.filter(c => c.owner === pid && !guarded.has(c) &&
    !state.units.some(u => u.owner === pid && u.x === c.x && u.y === c.y) &&
    enemiesOf(pid).some(e => chebyshev(e.x, e.y, c.x, c.y) <= Math.max(1, e.move)));
  const city = threatened.filter(c => chebyshev(c.x, c.y, unit.x, unit.y) <= 2)
    .sort((a, b) => chebyshev(a.x, a.y, unit.x, unit.y) - chebyshev(b.x, b.y, unit.x, unit.y))[0];
  if (!city) return false;
  guarded.add(city);
  const options = getReachableTiles(unit);
  if (!options.length) return false;
  const near = t => chebyshev(t.x, t.y, city.x, city.y) + tieBreak(t.x, t.y) * 0.5;
  const step = options.reduce((a, b) => (near(b) < near(a) ? b : a));
  if (chebyshev(step.x, step.y, city.x, city.y) >= chebyshev(unit.x, unit.y, city.x, city.y)) return false;
  moveUnit(unit, step.x, step.y);
  aiAttack(unit);
  return true;
}

// Weighted pick among the units this realm has researched. Dragons come first
// when allowed; Spartans are favoured for cities with enemies nearby.
function aiPickUnit(pid, city) {
  const D = difficulty(pid);
  const gold = state.players[pid].gold;
  if (canTrain(pid, 'dragon') && cityCanTrain(city, 'dragon') && dragonCount(pid) < DRAGON_CAP && gold >= unitCost(pid, 'dragon')) return 'dragon';
  const threatened = enemiesOf(pid).some(u => chebyshev(u.x, u.y, city.x, city.y) <= 3);
  // Catapults when a known enemy city is within reach of this one
  const siegeTarget = state.cities.some(c => c.owner !== pid && aiKnows(pid, c.x, c.y) && chebyshev(c.x, c.y, city.x, city.y) <= 6);
  // Counters: spearmen against visible cavalry and dragons, axemen against shields
  const foes = enemiesOf(pid).filter(u => chebyshev(u.x, u.y, city.x, city.y) <= 6);
  const mounted = foes.filter(u => hasSkill(u, 'mounted') || hasSkill(u, 'fly')).length;
  const shields = foes.filter(u => hasSkill(u, 'shield')).length;
  const weights = {
    warrior: 3, archer: 2, rider: 2,
    knight: gold >= 5 ? D.knightChance * 6 : 0,
    spartan: threatened ? 4 : 1,
    catapult: siegeTarget && !threatened ? 2 : 0.3,
    warship: harbourFor(city) ? (aiWantsSea(pid) ? 2 : 0.4) : 0,
    spearman: 1 + mounted * 1.5,
    swordsman: 2,
    axeman: 1 + shields * 1.5,
    berserker: threatened ? 0.6 : 1.4
  };
  // Realm personality: each realm leans on the units it is known for
  const lean = state.players[pid].faction.ai && state.players[pid].faction.ai.units;
  if (lean) Object.keys(lean).forEach(t => { if (weights[t] !== undefined) weights[t] *= lean[t]; });
  const options = Object.keys(weights).filter(t => canTrain(pid, t) && cityCanTrain(city, t) && gold >= unitCost(pid, t) && weights[t] > 0);
  if (!options.length) return null;
  let roll = Math.random() * options.reduce((s, t) => s + weights[t], 0);
  return options.find(t => (roll -= weights[t]) < 0) || options[0];
}

// Research one tech per turn, keeping a small reserve. Easy and Normal follow
// their wish list; Hard ("plan") picks what it needs right now.
function aiResearch(pid) {
  const p = state.players[pid];
  const D = difficulty(pid);
  // Easy and Normal: the realm's own favourites first, then the level's wish list
  const lean = (p.faction.ai && p.faction.ai.research) || [];
  const id = D.plan ? aiPlanResearch(pid) : [...lean, ...D.research].find(t => techState(pid, t) === 'available');
  if (id && p.gold - techCost(pid, id) >= 2) research(pid, id);
}

// Score each available tech by what it would do for this realm now
function aiPlanResearch(pid) {
  const options = Object.keys(TECHS).filter(id => techState(pid, id) === 'available');
  if (!options.length) return null;
  const mine = state.map.flat().filter(t => t.owner === pid);
  const threatened = state.cities.some(c => c.owner === pid && enemiesOf(pid).some(e => chebyshev(e.x, e.y, c.x, c.y) <= 3));
  const foeRiders = enemiesOf(pid).filter(u => hasSkill(u, 'mounted')).length;
  const value = id => {
    const t = TECHS[id];
    let v = 0;
    if (t.unit) v += { rider: 2, archer: 2, knight: 4, spartan: 4, dragon: 6, catapult: 3, warship: 1, spearman: 2, swordsman: 3, axeman: 2, berserker: 3 }[t.unit] || 2;
    if (id === 'drill' && foeRiders >= 1) v += 2;                         // pikes against cavalry
    if (id === 'forestry' && enemiesOf(pid).some(u => hasSkill(u, 'shield'))) v += 2; // axes against shields
    const lean = state.players[pid].faction.ai;
    if (lean && lean.research && lean.research.includes(id)) v += 1.5;    // realm personality (a tie-breaker, not over real needs)
    if (id === 'phalanx' && foeRiders >= 2) v += 3;                       // shield wall against cavalry
    if (id === 'masonry' && threatened) v += 5;                           // walls when under pressure (beats realm personality)
    if (id === 'farming') v += Math.min(3, mine.filter(t => t.terrain === TERRAIN.PLAINS && !t.farm).length / 2);
    if (id === 'mining') v += Math.min(4, mine.filter(t => t.hasGold).length * 2);
    if (id === 'forestry') v += Math.min(3, mine.filter(t => t.terrain === TERRAIN.FOREST).length / 2) + (threatened ? 1 : 0);
    if (id === 'bronzework') v += 2;
    if (id === 'seafaring') v += aiWantsSea(pid) ? 5 : (mine.some(t => t.terrain === TERRAIN.WATER) ? 1 : 0);
    return v - techCost(pid, id) / 6; // cheaper is better at equal value
  };
  return options.reduce((a, b) => (value(b) > value(a) ? b : a));
}

// Easy rivals stay calm early: they only go after the player near their own cities.
function aiMayTarget(pid, thing) {
  const D = difficulty(pid);
  if (!isHuman(thing.owner) || state.turn > D.calmTurns || state.players[pid].provoked) return true;
  return state.cities.some(c => c.owner === pid && chebyshev(c.x, c.y, thing.x, thing.y) <= 2);
}

// Attack the weakest enemy in range. Returns true if it attacked.
function aiAttack(unit) {
  const targets = getAttackTargets(unit).map(t => getUnitAt(t.x, t.y)).filter(t => aiMayTarget(unit.owner, t));
  if (targets.length === 0) return false;
  // Prefer weak targets; dragons prefer targets standing in a crowd (fire splash)
  const crowd = t => enemiesOf(unit.owner).filter(u => u !== t && chebyshev(u.x, u.y, t.x, t.y) === 1).length;
  const splash = t => (hasSkill(unit, 'splash') ? crowd(t) * 4 : 0);
  let value = t => -t.hp + splash(t);
  if (difficulty(unit.owner).focus) {
    // Focus fire: a sure kill first (worth more for expensive units), then the most
    // damage for the least counter-damage. Never trade the unit for nothing.
    value = t => {
      const p = combatPreview(unit, t);
      if (p.dies && !p.kills && difficulty(unit.owner).focusSafe !== false) return -Infinity;
      return (p.kills ? 100 + UNIT_TYPES[t.type].cost * 5 : 0) + p.dmg * 3 - p.counter * 2 - t.hp + splash(t);
    };
  }
  // Battlefields: a fight on mud promotes everyone on it, so pick fights that promote more of ours
  const base = value;
  value = t => base(t) + 6 * battlefieldStake(unit.owner, [unit, t]) - tieBreak(t.x, t.y) * 0.01;
  const best = targets.reduce((a, b) => (value(b) > value(a) ? b : a));
  if (value(best) === -Infinity) return false;
  attackTile(unit, best.x, best.y);
  return true;
}

// Realms with no cities are eliminated. Win when every rival is eliminated,
// lose when you have no cities left.
function checkVictory() {
  if (state.gameOver) return;
  eliminateRealms();
  if (state.simulation) return; // AI-vs-AI runs (tools/ai-sim.js) play on until one realm is left
  const alive = state.players.filter(p => p.alive);
  if (!alive.some(p => p.isHuman)) state.gameOver = 'defeat';
  else if (alive.length === 1) { state.gameOver = 'victory'; state.winner = alive[0].id; }
  if (state.gameOver) {
    state.selectedUnit = null;
    state.validMoves = [];
    state.validAttacks = [];
  }
}

function eliminateRealms() {
  state.players.forEach(p => {
    if (p.alive && !state.cities.some(c => c.owner === p.id)) {
      p.alive = false;
      if (state.stats && state.stats.out[p.id] == null) state.stats.out[p.id] = state.turn;
      state.units = state.units.filter(u => u.owner !== p.id);
      if (p.id !== me()) showToast(t('toast.eliminated', { name: p.faction.name }), 'skull');
      state.players.forEach(h => { if (h !== p && h.alive) logEvent(h.id, 'skull', t('event.eliminated', { name: p.faction.name }), 'good'); });
    }
  });
}
