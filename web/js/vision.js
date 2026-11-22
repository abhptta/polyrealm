// ==========================================
// 4b. VISION (live fog of war, the same rule for every realm)
// ==========================================
// Explored tiles stay on the map, but enemy units are only seen while one of
// your units or cities is close enough. The AI follows the same rule: it can
// only attack, chase or react to what its realm sees, and it remembers only
// the tiles it has seen (state.aiSeen), so it has to explore like a player.
const SIGHT = 2; // tiles; +1 from a mountain or for flyers

function sightRadius(src) {
  if (src.type && hasSkill(src, 'fly')) return SIGHT + 1;
  return SIGHT + (state.map[src.y][src.x].terrain === TERRAIN.MOUNTAIN ? 1 : 0);
}

// Vision is cached per realm and keyed on where its units and cities are, so
// no caller has to remember to invalidate it.
const visionCache = new Map();
function visionKey(pid) {
  let h = state.gridSize * 7 + state.units.length;
  for (const u of state.units) if (u.owner === pid) h = (Math.imul(h, 31) + u.x * 131 + u.y + 1) | 0;
  for (const c of state.cities) if (c.owner === pid) h = (Math.imul(h, 37) + c.x * 157 + c.y + 2) | 0;
  return h;
}

function visibleTiles(pid) {
  const key = visionKey(pid), hit = visionCache.get(pid);
  if (hit && hit.key === key && hit.map === state.map) return hit.set;
  const N = state.gridSize, set = new Uint8Array(N * N);
  const mark = s => {
    const r = sightRadius(s);
    for (let y = Math.max(0, s.y - r); y <= Math.min(N - 1, s.y + r); y++) {
      for (let x = Math.max(0, s.x - r); x <= Math.min(N - 1, s.x + r); x++) set[y * N + x] = 1;
    }
  };
  state.units.forEach(u => { if (u.owner === pid) mark(u); });
  state.cities.forEach(c => { if (c.owner === pid) mark(c); });
  visionCache.set(pid, { key, map: state.map, set });
  return set;
}

function canSee(pid, x, y) {
  return inBounds(x, y) && visibleTiles(pid)[y * state.gridSize + x] === 1;
}

// The unit on a tile as far as `pid` can tell (hidden enemies look like empty land)
function visibleUnitAt(pid, x, y) {
  const u = getUnitAt(x, y);
  return u && (u.owner === pid || canSee(pid, x, y)) ? u : null;
}

// ---- AI memory of the map ----
function aiSeenMap(pid) {
  state.aiSeen = state.aiSeen || {};
  const N = state.gridSize;
  if (!(state.aiSeen[pid] instanceof Uint8Array) || state.aiSeen[pid].length !== N * N) state.aiSeen[pid] = new Uint8Array(N * N);
  return state.aiSeen[pid];
}
function aiLook(pid) {
  const seen = aiSeenMap(pid), vis = visibleTiles(pid);
  for (let i = 0; i < vis.length; i++) if (vis[i]) seen[i] = 1;
}
function aiKnows(pid, x, y) {
  return aiSeenMap(pid)[y * state.gridSize + x] === 1;
}
// Nearest land this realm has never seen (null when all of it is known). Tiles
// near a spot another scout already claimed this turn are skipped, so scouts fan out.
// Ties between equally good tiles are broken by a per-game, per-turn hash of
// the tile, never by board scan order (which made the AI favour the north-west)
const tieBreak = (x, y) => pseudoNoise(x, y, (state.tieSalt || 0) + (state.turn || 0) * 7.31);

function aiFrontier(pid, from, claimed = []) {
  const seen = aiSeenMap(pid), N = state.gridSize;
  let best = null, bestD = Infinity;
  for (let i = 0; i < seen.length; i++) {
    if (seen[i]) continue;
    const x = i % N, y = (i / N) | 0;
    if (state.map[y][x].terrain === TERRAIN.WATER) continue;
    if (claimed.some(c => chebyshev(c.x, c.y, x, y) < 6)) continue;
    const d = chebyshev(x, y, from.x, from.y) + tieBreak(x, y) * 0.5;
    if (d < bestD) { bestD = d; best = { x, y }; }
  }
  return best || (claimed.length ? aiFrontier(pid, from) : null);
}
// Saves keep the AI memory as '0'/'1' strings
const packSeen = () => (state.aiSeen ? Object.fromEntries(Object.entries(state.aiSeen).map(([k, v]) => [k, Array.from(v).join('')])) : null);
function unpackSeen(packed, N) {
  if (!packed || typeof packed !== 'object') return {};
  const out = {};
  for (const [k, bits] of Object.entries(packed)) {
    if (typeof bits === 'string' && bits.length === N * N) out[k] = Uint8Array.from(bits, ch => (ch === '1' ? 1 : 0));
  }
  return out;
}
