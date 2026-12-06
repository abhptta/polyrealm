// ==========================================
// 4c. CITY LEVEL-UP REWARDS & SCORE
// ==========================================
// Each new city level offers a choice of two rewards. The player picks in the
// city panel; AI realms pick at once.
const CITY_REWARDS = {
  2: [
    { id: 'workshop', name: 'Workshop', icon: 'pick', text: '+1 gold per turn' },
    { id: 'watchtower', name: 'Watchtower', icon: 'target', text: 'Reveal the land 4 tiles around' }
  ],
  3: [
    { id: 'walls', name: 'Walls', icon: 'castle', text: 'Defend +50% here; a siege does not stop its gold' },
    { id: 'treasury', name: 'Treasury', icon: 'gold', text: '+5 gold now' }
  ],
  4: [
    { id: 'growth', name: 'Growth', icon: 'farm', text: '+3 population' },
    { id: 'borders', name: 'Borders', icon: 'map', text: 'Claim the land 2 tiles around' }
  ],
  5: [
    { id: 'park', name: 'Park', icon: 'tree', text: '+1 gold per turn' },
    { id: 'champion', name: 'Champion', icon: 'spartan', text: 'A free Spartan joins you' }
  ]
};
const rewardsFor = level => CITY_REWARDS[Math.min(level, 5)];

function applyCityReward(city, id) {
  const p = state.players[city.owner];
  if (id === 'workshop' || id === 'park') city.bonus = (city.bonus || 0) + 1;
  else if (id === 'treasury') p.gold += 5;
  else if (id === 'walls') city.walls = true;
  else if (id === 'growth') addCityPop(city, 3);
  else if (id === 'watchtower' && city.owner === me()) revealAround(city.x, city.y, 4);
  else if (id === 'borders') claimTerritory(city.owner, city.x, city.y, 2);
  else if (id === 'champion') {
    const spot = [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]
      .map(([dx, dy]) => ({ x: city.x + dx, y: city.y + dy }))
      .find(t => inBounds(t.x, t.y) && !getUnitAt(t.x, t.y) && state.map[t.y][t.x].terrain !== TERRAIN.WATER);
    if (spot) spawnUnit(city.owner, 'spartan', spot.x, spot.y);
    else p.gold += 5; // no room: the champion pays tribute instead
  }
}

// Called when a city reaches a new level
function offerCityReward(city) {
  if (!isHuman(city.owner)) {
    const threatened = state.units.some(u => u.owner !== city.owner && chebyshev(u.x, u.y, city.x, city.y) <= 3);
    const pick = { 2: 'workshop', 3: threatened ? 'walls' : 'treasury', 4: 'borders', 5: 'champion' }[Math.min(city.level, 5)];
    applyCityReward(city, pick);
    return;
  }
  city.pendingRewards = [...(city.pendingRewards || []), city.level];
  logEvent(city.owner, 'star', t('event.levelUp', { name: city.name, level: city.level }), 'good');
}

function chooseCityReward(city, id) {
  if (!city.pendingRewards || !city.pendingRewards.length) return false;
  const level = city.pendingRewards[0];
  if (!rewardsFor(level).some(r => r.id === id)) return false;
  city.pendingRewards.shift();
  applyCityReward(city, id);
  return true;
}

function revealAround(cx, cy, r) {
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) if (inBounds(x, y)) state.map[y][x].explored = true;
  }
}

// ---- Score (Chronicle mode, also shown at the end of every game) ----
const CHRONICLE_TURNS = 30;
const SCORE_BONUS = { easy: 1, normal: 1.25, hard: 1.5, extreme: 2 };

function realmScoreParts(pid) {
  const cities = state.cities.filter(c => c.owner === pid).reduce((s, c) => s + 100 + 50 * (c.level - 1), 0);
  const techs = state.players[pid].techs.reduce((s, t) => s + (TECHS[t] ? TECHS[t].tier * 40 : 0), 0);
  const land = state.map.reduce((s, row) => s + row.filter(t => t.owner === pid).length, 0) * 5;
  const army = state.units.filter(u => u.owner === pid).reduce((s, u) => s + UNIT_TYPES[u.type].cost * 5, 0);
  return { cities, techs, land, army };
}

function realmScore(pid) {
  const p = realmScoreParts(pid);
  return p.cities + p.techs + p.land + p.army;
}

function playerFinalScore() {
  return Math.round(realmScore(0) * (SCORE_BONUS[state.settings.difficulty] || 1));
}

// Chronicle ends after CHRONICLE_TURNS: you win if your realm has the highest score
function checkChronicleEnd() {
  if (state.gameOver || state.settings.mode !== 'chronicle' || state.turn <= CHRONICLE_TURNS) return;
  const alive = state.players.filter(p => p.alive);
  const top = alive.reduce((a, b) => (realmScore(b.id) > realmScore(a.id) ? b : a));
  state.winner = top.id;
  if (hotseat()) state.gameOver = top.isHuman ? 'victory' : 'defeat';
  else {
    const mine = realmScore(0);
    const best = Math.max(...state.players.filter(p => p.id !== 0 && p.alive).map(p => realmScore(p.id)), 0);
    state.gameOver = mine >= best ? 'victory' : 'defeat';
  }
  state.turn = CHRONICLE_TURNS;
}

function recordBestScore(score) {
  const key = APP_CONFIG.SAVE_KEY + '.best';
  const prev = Number(localStorage.getItem(key)) || 0;
  if (score > prev) localStorage.setItem(key, String(score));
  return Math.max(prev, score);
}

// ---- Veterans ----
// A unit that destroys 3 enemies becomes a Veteran: +5 max HP and fully healed.
const VETERAN_KILLS = 3;
const VETERAN_HP = 5;

function creditKill(unit) {
  if (unit) statBump(unit.owner, 'kills');
  if (!unit || !state.units.includes(unit)) return;
  unit.kills = (unit.kills || 0) + 1;
  if (unit.veteran || unit.kills < VETERAN_KILLS) return;
  promoteVeteran(unit);
  if (unit.owner === me()) showToast(t('toast.veteranYou', { name: unitName(unit), hp: VETERAN_HP }), 'star');
}

// Veteran rank, from 3 kills or from a fight on a battlefield (structures.js)
function promoteVeteran(unit, why = '', order = 0) {
  if (unit.veteran) return false;
  unit.veteran = true;
  if (why) statBump(unit.owner, 'promoted');
  unit.maxHp += VETERAN_HP;
  unit.hp = unit.maxHp;
  logEvent(unit.owner, 'star', t('event.veteran', { name: unitName(unit), why }), 'good');
  if (typeof animatePromotion === 'function') animatePromotion(unit, order);
  return true;
}

// ---- Ancient ruins ----
// The first unit to step onto ruins explores them and gets one random find.
const RUIN_FINDS = {
  gold:    { key: 'ruin.gold' },
  tech:    { key: 'ruin.tech' },
  maps:    { key: 'ruin.maps' },
  recruit: { key: 'ruin.recruit' }
};

function exploreRuins(unit) {
  const tile = state.map[unit.y][unit.x];
  if (!tile.ruins) return null;
  tile.ruins = false;
  const pid = unit.owner, p = state.players[pid];
  const techs = Object.keys(TECHS).filter(id => techState(pid, id) === 'available').sort((a, b) => TECHS[a].tier - TECHS[b].tier);
  const spot = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]
    .map(([dx, dy]) => ({ x: unit.x + dx, y: unit.y + dy }))
    .find(s => inBounds(s.x, s.y) && state.map[s.y][s.x].terrain !== TERRAIN.WATER && !getUnitAt(s.x, s.y));
  const finds = ['gold', 'maps'];
  if (techs.length) finds.push('tech');
  if (spot) finds.push('recruit');
  const find = finds[Math.floor(Math.random() * finds.length)];
  let detail = t(RUIN_FINDS[find].key);
  if (find === 'gold') p.gold += 10;
  if (find === 'tech') { p.techs.push(techs[0]); detail = t('ruin.techNamed', { name: techName(techs[0]) }); }
  if (find === 'maps') {
    if (isHuman(pid)) {
      if (pid === me()) for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) if (inBounds(tile.x + dx, tile.y + dy)) state.map[tile.y + dy][tile.x + dx].explored = true;
    } else p.gold += 5; // rivals don't use fog, so maps are worth gold to them
  }
  if (find === 'recruit') {
    spawnUnit(pid, 'warrior', spot.x, spot.y);
    const w = state.units[state.units.length - 1];
    w.moved = true; w.attacked = true;
  }
  animateCapture(tile.x, tile.y, '#fbbf24');
  if (pid === me()) {
    showToast(t('toast.ruins', { detail }), 'ruins');
    sfx('ruins');
    if (typeof updateHUD === 'function' && state.players.length) updateHUD();
  }
  return find;
}
