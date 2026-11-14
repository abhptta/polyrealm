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
    { id: 'walls', name: 'Walls', icon: 'castle', text: 'Your units defend +50% here' },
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
  else if (id === 'watchtower' && city.owner === 0) revealAround(city.x, city.y, 4);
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
  if (city.owner !== 0) {
    const threatened = state.units.some(u => u.owner !== city.owner && chebyshev(u.x, u.y, city.x, city.y) <= 3);
    const pick = { 2: 'workshop', 3: threatened ? 'walls' : 'treasury', 4: 'borders', 5: 'champion' }[Math.min(city.level, 5)];
    applyCityReward(city, pick);
    return;
  }
  city.pendingRewards = [...(city.pendingRewards || []), city.level];
  logEvent('star', `${city.name} reached level ${city.level}: choose a reward`, 'good');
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
const SCORE_BONUS = { easy: 1, normal: 1.25, hard: 1.5 };

function realmScore(pid) {
  const cities = state.cities.filter(c => c.owner === pid);
  const cityPts = cities.reduce((s, c) => s + 100 + 50 * (c.level - 1), 0);
  const techPts = state.players[pid].techs.reduce((s, t) => s + (TECHS[t] ? TECHS[t].tier * 40 : 0), 0);
  const land = state.map.reduce((s, row) => s + row.filter(t => t.owner === pid).length, 0) * 5;
  const army = state.units.filter(u => u.owner === pid).reduce((s, u) => s + UNIT_TYPES[u.type].cost * 5, 0);
  return cityPts + techPts + land + army;
}

function playerFinalScore() {
  return Math.round(realmScore(0) * (SCORE_BONUS[state.settings.difficulty] || 1));
}

// Chronicle ends after CHRONICLE_TURNS: you win if your realm has the highest score
function checkChronicleEnd() {
  if (state.gameOver || state.settings.mode !== 'chronicle' || state.turn <= CHRONICLE_TURNS) return;
  const mine = realmScore(0);
  const best = Math.max(...state.players.filter(p => p.id !== 0 && p.alive).map(p => realmScore(p.id)), 0);
  state.gameOver = mine >= best ? 'victory' : 'defeat';
  state.turn = CHRONICLE_TURNS;
}

function recordBestScore(score) {
  const key = APP_CONFIG.SAVE_KEY + '.best';
  const prev = Number(localStorage.getItem(key)) || 0;
  if (score > prev) localStorage.setItem(key, String(score));
  return Math.max(prev, score);
}
