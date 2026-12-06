// ==========================================
// 4c. NAVAL (harbours, boats, warships)
// ==========================================
// Seafaring lets a realm build a Harbour on water inside its borders. A land
// unit that steps onto a harbour boards a boat: it keeps its HP but uses boat
// stats on the water, and gets its own stats back when it steps ashore (which
// ends its turn). Warships are trained at a city with a harbour and never
// leave the water. Their range 2 reaches units on the coast.
const BOAT = { atk: 1, def: 1, move: 3, range: 1 };

const isWater = (x, y) => state.map[y][x].terrain === TERRAIN.WATER;
const afloat = unit => !!unit.land || hasSkill(unit, 'naval');

// Can this unit stand on (x, y) at all?
function canStand(unit, x, y) {
  if (state.map[y][x].ridge) return false; // the Great Wall's peaks: nobody stands there, flyers included
  if (hasSkill(unit, 'fly')) return true;
  if (hasSkill(unit, 'naval')) return isWater(x, y);
  return isWater(x, y) ? !!unit.land || ownHarbour(unit.owner, x, y) : true;
}
const ownHarbour = (pid, x, y) => !!state.map[y][x].harbour && state.map[y][x].owner === pid;

function embark(unit) {
  unit.land = { type: unit.type, name: unit.name, atk: unit.atk, def: unit.def, move: unit.move, range: unit.range, skills: unit.skills };
  Object.assign(unit, BOAT, { name: `${unit.land.name} (boat)`, skills: [] });
}
function disembark(unit) {
  Object.assign(unit, unit.land);
  delete unit.land;
  unit.attacked = true; // stepping ashore takes the whole turn
}

// Called after every move: board at a harbour, or land from the water
function afterMove(unit) {
  if (hasSkill(unit, 'fly') || hasSkill(unit, 'naval')) return;
  const water = isWater(unit.x, unit.y);
  if (water && !unit.land) embark(unit);
  else if (!water && unit.land) disembark(unit);
}

// A free harbour tile near a city (warships are launched there)
function harbourFor(city) {
  for (let y = city.y - 2; y <= city.y + 2; y++) {
    for (let x = city.x - 2; x <= city.x + 2; x++) {
      if (inBounds(x, y) && ownHarbour(city.owner, x, y) && !getUnitAt(x, y)) return { x, y };
    }
  }
  return null;
}

// Connected landmasses, numbered (water = -1). Terrain never changes between
// land and water, so this is cached per map.
let landCache = null;
function landmass(x, y) {
  if (!landCache || landCache.map !== state.map) {
    const N = state.gridSize, ids = new Int32Array(N * N).fill(-1);
    let next = 0;
    for (let i = 0; i < N * N; i++) {
      if (ids[i] !== -1 || isWater(i % N, (i / N) | 0)) continue;
      const stack = [i];
      ids[i] = next;
      while (stack.length) {
        const j = stack.pop(), jx = j % N, jy = (j / N) | 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nx = jx + dx, ny = jy + dy, k = ny * N + nx;
            if (inBounds(nx, ny) && ids[k] === -1 && !isWater(nx, ny)) { ids[k] = next; stack.push(k); }
          }
        }
      }
      next++;
    }
    landCache = { map: state.map, ids };
  }
  return landCache.ids[y * state.gridSize + x];
}
// Does a land unit need a boat to reach this goal?
const needsSea = (unit, goal) => !hasSkill(unit, 'fly') && !afloat(unit) && landmass(unit.x, unit.y) !== landmass(goal.x, goal.y);

// ---- AI at sea ----
// Head for the goal over water if it lies across the sea: walk to the nearest
// own harbour, board, sail, and step ashore once the land is closer to the goal.
function aiNavalStep(unit, goal) {
  if (afloat(unit)) {
    // Follow the sea route (not the straight line, which runs into headlands) and
    // only step ashore on the goal's own island, never back onto the home coast
    const options = getReachableTiles(unit);
    if (!options.length) return true;
    const field = seaRoute(goal, hasSkill(unit, 'naval'));
    const N = state.gridSize, d = t => field[t.y * N + t.x];
    // Boats (attack 1, defence 1) keep clear of enemy warships and flyers they can see
    const boat = !hasSkill(unit, 'naval'), risk = t => (boat && isWater(t.x, t.y) ? seaThreat(unit.owner, t.x, t.y) * 3 : 0);
    const k = t => d(t) + risk(t) + tieBreak(t.x, t.y) * 0.5;
    const step = options.reduce((a, b) => (k(b) < k(a) ? b : a));
    if (d(step) + risk(step) < d(unit) + risk(unit)) { moveUnit(unit, step.x, step.y); aiAttack(unit); }
    return true;
  }
  if (!needsSea(unit, goal)) return false;
  const home = landmass(unit.x, unit.y);
  const harbours = [];
  state.map.forEach(row => row.forEach(t => {
    if (ownHarbour(unit.owner, t.x, t.y) && !getUnitAt(t.x, t.y) &&
      [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]].some(([dx, dy]) => inBounds(t.x + dx, t.y + dy) && landmass(t.x + dx, t.y + dy) === home)) harbours.push(t);
  }));
  if (!harbours.length) return false;
  if (harbours.every(h => seaThreat(unit.owner, h.x, h.y))) return false; // wait for the sea to clear
  const pd = t => chebyshev(t.x, t.y, unit.x, unit.y) + tieBreak(t.x, t.y) * 0.5;
  const port = harbours.reduce((a, b) => (pd(b) < pd(a) ? b : a));
  return aiStepToward(unit, port, true);
}

// Visible enemies that fight over water (warships, flyers) and could reach a tile next turn
const seaThreat = (pid, x, y) => enemiesOf(pid).filter(e => (hasSkill(e, 'naval') || hasSkill(e, 'fly')) && chebyshev(e.x, e.y, x, y) <= Math.max(3, e.move + e.range - 1)).length;

// Steps from every tile to the goal, moving over water and (for boats) over the
// goal's own island. Tiles that cannot get there are Infinity.
function seaRoute(goal, warship) {
  const N = state.gridSize, field = new Float64Array(N * N).fill(Infinity);
  const mass = isWater(goal.x, goal.y) || warship ? -2 : landmass(goal.x, goal.y);
  const open = (x, y) => isWater(x, y) || landmass(x, y) === mass;
  const queue = [goal.y * N + goal.x];
  field[queue[0]] = 0;
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q], x = i % N, y = (i / N) | 0;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy, k = ny * N + nx;
        if (inBounds(nx, ny) && field[k] === Infinity && open(nx, ny)) { field[k] = field[i] + 1; queue.push(k); }
      }
    }
  }
  return field;
}

// Build a harbour when something this realm wants lies across the sea
function aiBuildHarbour(pid) {
  const p = state.players[pid];
  if (!hasTech(pid, 'seafaring') || p.gold < 7) return;
  if (state.map.some(row => row.some(t => ownHarbour(pid, t.x, t.y)))) return;
  const spot = state.map.flat().find(t => t.owner === pid && isWater(t.x, t.y) && !t.harbour && !getUnitAt(t.x, t.y));
  if (spot) harvestTile(pid, spot);
}
