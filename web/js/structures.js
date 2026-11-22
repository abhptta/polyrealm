'use strict';
/* exported CITY_RUIN_COST, CITY_RUIN_LEVEL, placeCityRuins, canReviveCity, reviveCity, drawCityRuin */
// ==========================================
// 7c. MAP STRUCTURES: ruined cities
// ==========================================
// A ruined city is a fallen town left on the map. A unit that starts its turn
// on one may pay CITY_RUIN_COST gold to raise it again: it becomes a level
// CITY_RUIN_LEVEL city of that unit's realm (without the level-up rewards).
// Ruins are placed when the map is made (premade maps mark them with 'c').
// Cities taken in war are captured, not razed, so war never makes new ruins.
const CITY_RUIN_COST = 5;
const CITY_RUIN_LEVEL = 3;
const CITY_RUIN_NAMES = ['Emberfall', 'Greyhollow', 'Duskmere', 'Stonereach', 'Cinderwatch', 'Hollowmere', 'Ravenford', 'Old Thornwall', 'Ashenvale', 'Briarholt', 'Saltmarsh', 'Windscar'];

function nameCityRuin(t) {
  const used = new Set(state.map.flat().map(x => x.ruinName).filter(Boolean));
  t.ruinName = CITY_RUIN_NAMES.find(n => !used.has(n)) || 'Lost Keep';
}

// A few ruins on open land, away from capitals, villages and each other
function placeCityRuins(N) {
  const cap = Math.max(2, Math.floor(N / 8));
  const spots = [];
  for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
    const t = state.map[y][x];
    if (t.terrain !== TERRAIN.PLAINS && t.terrain !== TERRAIN.FOREST) continue;
    if (t.owner !== null || t.hasVillage || t.ruins || getCityAt(x, y)) continue;
    if (state.cities.some(c => chebyshev(c.x, c.y, x, y) < 4)) continue;
    spots.push(t);
  }
  let placed = 0;
  while (placed < cap && spots.length) {
    const t = spots.splice(Math.floor(Math.random() * spots.length), 1)[0];
    if (state.map.flat().some(o => o.cityRuin && chebyshev(o.x, o.y, t.x, t.y) < 5)) continue;
    t.cityRuin = true; t.terrain = TERRAIN.PLAINS;
    nameCityRuin(t);
    placed++;
  }
}

// The unit must start its turn on the ruin (like founding a city), and its realm must have the gold
function canReviveCity(unit) {
  const t = state.map[unit.y][unit.x];
  return !!(t.cityRuin && !unit.moved && !unit.attacked && !unit.land && state.players[unit.owner].gold >= CITY_RUIN_COST);
}

function reviveCity(unit) {
  const t = state.map[unit.y][unit.x];
  if (!canReviveCity(unit)) return null;
  const p = state.players[unit.owner];
  p.gold -= CITY_RUIN_COST;
  t.cityRuin = false;
  const name = t.ruinName || `${p.faction.name} Haven`;
  state.cities.push({
    id: 'city_' + Math.random().toString(36).slice(2, 9),
    name, x: unit.x, y: unit.y, owner: unit.owner,
    level: CITY_RUIN_LEVEL, pop: 0, maxPop: CITY_RUIN_LEVEL + 1, isCapital: false, revived: true
  });
  claimTerritory(unit.owner, unit.x, unit.y);
  animateCapture(unit.x, unit.y, p.faction.color);
  if (typeof animateLevelUp === 'function') animateLevelUp(state.cities[state.cities.length - 1]);
  if (unit.owner === me()) sfx('capture');
  unit.moved = true;
  unit.attacked = true;
  revealFog(me());
  return name;
}

// Sprite: broken curtain walls, a toppled tower and scorched rubble, with
// weeds growing through: clearly a fallen town, not the pillared ancient ruins
function drawCityRuin(x, y, v) {
  ctx.beginPath(); ctx.ellipse(x, y + 2, 19, 7.5, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fill();
  // Scorched ground
  ctx.beginPath(); ctx.ellipse(x, y + 2, 15, 5.5, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(68, 52, 40, 0.45)'; ctx.fill();
  const wall = (wx, wy, w, h, light) => {
    ctx.fillStyle = light ? '#a8a29e' : '#78716c'; ctx.fillRect(wx, wy - h, w, h);
    ctx.fillStyle = '#57534e'; ctx.fillRect(wx, wy - h, w, 1.5); // broken top
  };
  // Left wall stub with a gap, right wall lower
  wall(x - 15, y + 1, 7, 10, true);
  wall(x - 7, y - 2, 4, 5, true);
  wall(x + 5, y - 2, 9, 7, false);
  // Crenel teeth left standing
  ctx.fillStyle = '#a8a29e'; ctx.fillRect(x - 15, y - 12, 2.5, 2.5); ctx.fillRect(x - 10.5, y - 11, 2.5, 1.5);
  // Toppled tower: a leaning stump with a dark doorway
  ctx.save(); ctx.translate(x - 1, y - 3); ctx.rotate(v % 2 ? 0.22 : -0.18);
  ctx.fillStyle = '#d6d3d1'; ctx.fillRect(-4, -13, 8, 13);
  ctx.fillStyle = '#a8a29e'; ctx.fillRect(1, -13, 3, 13);
  ctx.fillStyle = '#292524'; ctx.fillRect(-1.5, -6, 3, 6);
  ctx.beginPath(); ctx.moveTo(-4, -13); ctx.lineTo(-1, -16); ctx.lineTo(2, -13.5); ctx.lineTo(4, -15); ctx.lineTo(4, -13); ctx.closePath(); ctx.fillStyle = '#d6d3d1'; ctx.fill();
  ctx.restore();
  // Rubble and a charred beam
  ctx.fillStyle = '#78716c';
  [[-4, 5, 3], [3, 6, 2.5], [9, 4, 2], [-11, 4, 2.2]].forEach(([dx, dy, r]) => { ctx.beginPath(); ctx.ellipse(x + dx, y + dy, r, r * 0.65, 0, 0, Math.PI * 2); ctx.fill(); });
  ctx.save(); ctx.translate(x + 6, y + 3); ctx.rotate(-0.35); ctx.fillStyle = '#3f2a1d'; ctx.fillRect(-6, -1, 12, 2); ctx.restore();
  // Weeds
  ctx.strokeStyle = '#4d7c0f'; ctx.lineWidth = 1.2;
  [[-13, 3], [12, 2], [0, 7]].forEach(([dx, dy]) => { ctx.beginPath(); ctx.moveTo(x + dx, y + dy); ctx.lineTo(x + dx - 1.5, y + dy - 4); ctx.moveTo(x + dx, y + dy); ctx.lineTo(x + dx + 1.5, y + dy - 3.5); ctx.stroke(); });
}
