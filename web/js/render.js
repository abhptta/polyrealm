// ==========================================
// 6. 2.5D ISOMETRIC RENDERER & CAMERA
// ==========================================
const TILE_W = 68;
const TILE_H = 34;

function gridToScreen(gx, gy) {
  return {
    x: (gx - gy) * (TILE_W / 2),
    y: (gx + gy) * (TILE_H / 2)
  };
}

// Per-terrain vertical offset of the tile's top face (must match renderLoop)
function tileYOffset(tile) {
  if (!tile.explored) return 4;
  return { water: 5, forest: -1, mountain: -3, ashland: -1 }[tile.terrain] || 0;
}

// Screen (CSS px) -> grid tile. Tests the rough tile and its neighbours against
// their actual drawn diamonds, so raised/lowered tiles are picked correctly.
function screenToGrid(sx, sy) {
  const wx = (sx - view.w / 2) / state.camera.zoom - state.camera.x;
  const wy = (sy - view.h / 2) / state.camera.zoom - state.camera.y;
  const gx = Math.floor((wx / (TILE_W / 2) + wy / (TILE_H / 2)) / 2);
  const gy = Math.floor((wy / (TILE_H / 2) - wx / (TILE_W / 2)) / 2);
  let best = { x: gx, y: gy }, bestD = Infinity;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const x = gx + dx, y = gy + dy;
      if (!inBounds(x, y)) continue;
      const p = gridToScreen(x, y);
      const d = Math.abs(wx - p.x) / (TILE_W / 2) + Math.abs(wy - p.y - tileYOffset(state.map[y][x])) / (TILE_H / 2);
      if (d <= 1 && d < bestD) { bestD = d; best = { x, y }; }
    }
  }
  return best;
}

function centerCameraOn(x, y) {
  const pos = gridToScreen(x, y);
  state.camera.x = -pos.x;
  state.camera.y = -pos.y;
  requestRender();
}

function centerCameraOnCapital() {
  const cap = state.cities.find(c => c.owner === me() && c.isCapital) || state.cities.find(c => c.owner === me()) || state.cities[0];
  if (!cap) return;
  const pos = gridToScreen(cap.x, cap.y);
  state.camera.x = -pos.x;
  state.camera.y = -pos.y;
  state.camera.zoom = 1.05;
  requestRender();
}

document.getElementById('btn-center').onclick = centerCameraOnCapital;

// The canvas is sized in device pixels so it stays sharp on Retina screens;
// all drawing and input use CSS pixels (view.w x view.h).
const view = { w: 0, h: 0, dpr: 1 };
function resizeCanvas() {
  view.w = window.innerWidth;
  view.h = window.innerHeight;
  view.dpr = Math.min(window.devicePixelRatio || 1, 3);
  canvas.width = Math.round(view.w * view.dpr);
  canvas.height = Math.round(view.h * view.dpr);
  requestRender();
}
window.addEventListener('resize', resizeCanvas);

// Only redraw when something changed (saves battery on phones)
let needsRender = true;
function requestRender() { needsRender = true; }

// ---------- Palette ----------
// Light comes from the upper left: left faces lighter than right faces.
const TERRAIN_STYLE = {
  plains:   { top: ['#93c76c', '#8cc166', '#98cb72'], left: '#6c9d4b', right: '#56803b', depth: 10 },
  forest:   { top: ['#66a457', '#5f9d51', '#6aa85c'], left: '#4a7d3f', right: '#3b6633', depth: 11 },
  mountain: { top: ['#8f97a5', '#878f9d', '#959dab'], left: '#6d7482', right: '#565d69', depth: 14 },
  ashland:  { top: ['#4d4642', '#47403c', '#534b46'], left: '#35302c', right: '#282320', depth: 11 },
  water:    { top: ['#3584c4', '#2f7dbd', '#3a8acb'], left: '#25689f', right: '#1d5585', depth: 4 },
  fog:      { top: ['#151a26', '#131823', '#171c29'], left: '#0f131c', right: '#0b0e15', depth: 8 }
};
const FARM_TOP = '#b8c662';

function hexToRgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

// Stable per-tile variation so the ground doesn't look like a flat grid
function tileVariant(x, y) {
  return ((x * 73856093) ^ (y * 19349663)) >>> 0;
}

function diamondPath(cx, cy, w = TILE_W, h = TILE_H) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - h / 2);
  ctx.lineTo(cx + w / 2, cy);
  ctx.lineTo(cx, cy + h / 2);
  ctx.lineTo(cx - w / 2, cy);
  ctx.closePath();
}

function drawTile(cx, cy, style, top) {
  const w = TILE_W, h = TILE_H, d = style.depth;
  // Left side
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, cy);
  ctx.lineTo(cx, cy + h / 2);
  ctx.lineTo(cx, cy + h / 2 + d);
  ctx.lineTo(cx - w / 2, cy + d);
  ctx.closePath();
  ctx.fillStyle = style.left;
  ctx.fill();
  // Right side
  ctx.beginPath();
  ctx.moveTo(cx + w / 2, cy);
  ctx.lineTo(cx, cy + h / 2);
  ctx.lineTo(cx, cy + h / 2 + d);
  ctx.lineTo(cx + w / 2, cy + d);
  ctx.closePath();
  ctx.fillStyle = style.right;
  ctx.fill();
  // Top face + soft highlight on the upper half
  diamondPath(cx, cy);
  ctx.fillStyle = top;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx, cy - h / 2);
  ctx.lineTo(cx + w / 2, cy);
  ctx.lineTo(cx - w / 2, cy);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.fill();
  diamondPath(cx, cy);
  ctx.strokeStyle = 'rgba(0,0,0,0.14)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function renderLoop() {
  if (needsRender || animating()) {
    needsRender = false;
    drawFrame();
  }
  requestAnimationFrame(renderLoop);
}

function drawFrame() {
  // Transparent canvas over the CSS background gradient
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  if (state.map.length === 0) return;

  ctx.save();
  ctx.translate(view.w / 2, view.h / 2);
  ctx.scale(state.camera.zoom, state.camera.zoom);
  ctx.translate(state.camera.x, state.camera.y);

  const N = state.gridSize;
  const key = (x, y) => y * N + x;
  const viewer = me(), sees = visibleTiles(viewer);
  // Enemy units are only drawn where you can see them right now
  const unitAt = new Map(state.units.filter(u => u.owner === viewer || sees[key(u.x, u.y)]).map(u => [key(u.x, u.y), u]));
  const cityAt = new Map(state.cities.map(c => [key(c.x, c.y), c]));
  const moves = new Set(state.validMoves.map(m => key(m.x, m.y)));
  const attacks = new Set(state.validAttacks.map(a => key(a.x, a.y)));

  // Visible world rectangle (with a margin for tall props) for culling
  const z = state.camera.zoom;
  const minX = -view.w / 2 / z - state.camera.x - TILE_W, maxX = view.w / 2 / z - state.camera.x + TILE_W;
  const minY = -view.h / 2 / z - state.camera.y - TILE_H, maxY = view.h / 2 / z - state.camera.y + TILE_H * 2;

  const cache = terrainCache();

  // Remembered but not currently seen: one dim layer. With the terrain cache, terrain
  // and dim layer are composited into one image (rebuilt only when sight or terrain
  // changes), so a frame is one copy; filling ~1000 diamonds at Retina resolution
  // every frame cost ~12 ms on the Large board.
  const dim = cache && dimCache(cache, sees);
  if (dim) blitTerrainCache(dim);
  else if (cache) blitTerrainCache(cache);
  else { ctx.beginPath(); dimPath(sees, minX, maxX, minY, maxY); ctx.fillStyle = DIM_FILL; ctx.fill(); }

  const unitsToDraw = [];
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const tile = state.map[y][x];
      const pos = gridToScreen(x, y);
      if (pos.x < minX || pos.x > maxX || pos.y < minY || pos.y > maxY) continue;
      const cy = pos.y + tileYOffset(tile);
      if (!cache) { drawTerrain(x, y, tile, pos.x, cy); drawTerritory(x, y, tile, pos.x, cy); }
      if (!tile.explored) continue;

      // Highlights
      if (state.selectedTile && state.selectedTile.x === x && state.selectedTile.y === y) drawSelection(pos.x, cy);
      if (moves.has(key(x, y))) drawMoveTarget(pos.x, cy);
      if (attacks.has(key(x, y))) drawAttackTarget(pos.x, cy);

      const city = cityAt.get(key(x, y));
      if (city) drawCity(pos.x, cy, state.players[city.owner].faction, city);

      const unit = unitAt.get(key(x, y));
      if (unit) unitsToDraw.push({ unit, x: pos.x, y: cy });
      if (unit && !unitMoving(unit)) drawUnit(pos.x, cy, unit, state.players[unit.owner].faction);
    }
  }

  // Moving units are drawn last so they slide over the tiles they cross
  unitsToDraw.forEach(({ unit }) => {
    const p = unitMoving(unit);
    if (p) drawUnit(p.x, p.y, unit, state.players[unit.owner].faction);
  });
  drawEffects();

  ctx.restore();
}

// Static terrain of one tile: the block, water waves and props (trees, peaks, villages, farms)
function drawTerrain(x, y, tile, px, cy) {
  const v = tileVariant(x, y);
  if (!tile.explored) {
    drawTile(px, cy, TERRAIN_STYLE.fog, TERRAIN_STYLE.fog.top[v % 3]);
    return;
  }
  const style = TERRAIN_STYLE[tile.terrain] || TERRAIN_STYLE.plains;
  drawTile(px, cy, style, tile.farm ? FARM_TOP : tile.battlefield ? MUD_TOP[v % 3] : style.top[v % 3]);
  if (tile.terrain === TERRAIN.WATER) {
    drawWaves(px, cy, v);
    if (tile.fish) drawFish(px, cy, v);
    if (tile.harbour) drawHarbour(px, cy);
  }
  if (tile.terrain === TERRAIN.FOREST) {
    drawTree(px - 9, cy - 1, 1);
    drawTree(px + 9, cy + 1, 0.9);
    if (v % 2) drawTree(px, cy + 6, 0.8);
  } else if (tile.terrain === TERRAIN.MOUNTAIN) {
    if (tile.ridge) drawRidge(px, cy, v); else drawMountainPeak(px, cy, tile.hasGold, v);
  } else if (tile.hasVillage) {
    drawVillage(px, cy);
  } else if (tile.cityRuin) {
    drawCityRuin(px, cy, v);
  } else if (tile.crownStone) {
    if (tile.battlefield) drawBattlefield(px, cy, v);
    drawCrownStone(px, cy);
  } else if (tile.battlefield) {
    drawBattlefield(px, cy, v);
  } else if (tile.ruins) {
    drawRuins(px, cy, v);
  } else if (tile.farm) {
    drawFarm(px, cy);
  }
  if (tile.crown && !tile.crownStone) drawCrownMark(px, cy);
}

// Territory: light tint + outline only on the border edges
function drawTerritory(x, y, tile, px, cy) {
  if (!tile.explored || tile.owner === null) return;
  const ownerOf = (ox, oy) => (inBounds(ox, oy) ? state.map[oy][ox].owner : null);
  const f = state.players[tile.owner].faction;
  diamondPath(px, cy);
  ctx.fillStyle = hexToRgba(f.color, 0.16);
  ctx.fill();
  drawBorderEdges(px, cy, f, [
    ownerOf(x, y - 1) !== tile.owner, // top-right edge
    ownerOf(x + 1, y) !== tile.owner, // bottom-right edge
    ownerOf(x, y + 1) !== tile.owner, // bottom-left edge
    ownerOf(x - 1, y) !== tile.owner  // top-left edge
  ]);
}

// ---- Terrain cache ----
// Terrain only changes when tiles are explored, harvested or settled, so it is
// drawn once into an offscreen canvas and reused every frame. The cache is keyed
// on a signature of every tile, so no code has to remember to invalidate it.
// When zoomed in so far that the cache would be too big, tiles are drawn directly
// (few tiles are visible then, so that is cheap).
const CACHE_MAX_PIXELS = 12e6; // stay well under iOS Safari's canvas memory limit
let terrainCacheData = null;

function terrainSignature() {
  let h = state.gridSize;
  for (const row of state.map) {
    for (const t of row) {
      const bits = (t.explored ? 1 : 0) | (t.farm ? 2 : 0) | (t.hasGold ? 4 : 0) | (t.hasVillage ? 8 : 0) | (t.ruins ? 16 : 0) | (t.fish ? 32 : 0) | (t.harbour ? 64 : 0) | (t.cityRuin ? 128 : 0) | (t.battlefield ? 256 : 0);
      h = (Math.imul(h, 31) + bits * 7 + t.terrain.length + t.terrain.charCodeAt(0) + (t.owner === null ? 0 : t.owner + 1) * 977) | 0;
    }
  }
  return h;
}

// The cache is drawn at exactly the on-screen scale once the zoom has settled, so
// each frame is a pixel-aligned copy (rescaling a board-sized image cost ~5 ms per
// frame). While pinching, the last cache is stretched instead of rebuilt.
const ZOOM_SETTLE_MS = 180;
const zoomSeen = { z: 0, at: 0, timer: 0 };
function terrainCache() {
  const N = state.gridSize;
  const now = performance.now();
  if (state.camera.zoom !== zoomSeen.z) {
    zoomSeen.z = state.camera.zoom; zoomSeen.at = now;
    clearTimeout(zoomSeen.timer);
    zoomSeen.timer = setTimeout(requestRender, ZOOM_SETTLE_MS + 20); // rebuild sharp once settled
  }
  const exact = state.camera.zoom * view.dpr;
  const settling = now - zoomSeen.at < ZOOM_SETTLE_MS;
  const want = settling && terrainCacheData && terrainCacheData.N === N ? terrainCacheData.scale : exact;
  // World bounds of the whole board, with room for tall props above and block sides below
  const bx = -N * TILE_W / 2 - 4, by = -TILE_H - 50, bw = N * TILE_W + 8, bh = N * TILE_H + TILE_H + 80;
  if (bw * bh * want * want > CACHE_MAX_PIXELS) return null;
  const sig = terrainSignature();
  const c = terrainCacheData;
  if (c && c.sig === sig && c.scale === want && c.N === N) return c;
  const off = (c && c.canvas) || document.createElement('canvas');
  off.width = Math.ceil(bw * want);
  off.height = Math.ceil(bh * want);
  const main = ctx;
  ctx = off.getContext('2d');
  ctx.setTransform(want, 0, 0, want, -bx * want, -by * want);
  ctx.clearRect(bx, by, bw, bh);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const tile = state.map[y][x], pos = gridToScreen(x, y);
      drawTerrain(x, y, tile, pos.x, pos.y + tileYOffset(tile));
    }
  }
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const tile = state.map[y][x], pos = gridToScreen(x, y);
      drawTerritory(x, y, tile, pos.x, pos.y + tileYOffset(tile));
    }
  }
  ctx = main;
  terrainCacheData = { canvas: off, sig, scale: want, N, x: bx, y: by, w: bw, h: bh };
  return terrainCacheData;
}

const DIM_FILL = 'rgba(6, 8, 13, 0.32)';
function dimPath(sees, minX = -Infinity, maxX = Infinity, minY = -Infinity, maxY = Infinity) {
  const N = state.gridSize;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const tile = state.map[y][x];
      if (!tile.explored || sees[y * N + x]) continue;
      const pos = gridToScreen(x, y);
      if (pos.x < minX || pos.x > maxX || pos.y < minY || pos.y > maxY) continue;
      const cy = pos.y + tileYOffset(tile);
      ctx.moveTo(pos.x, cy - TILE_H / 2); ctx.lineTo(pos.x + TILE_W / 2, cy); ctx.lineTo(pos.x, cy + TILE_H / 2); ctx.lineTo(pos.x - TILE_W / 2, cy); ctx.closePath();
    }
  }
}

// Terrain cache plus the dim layer, at the same scale and bounds
let dimCacheData = null;
function dimCache(tc, sees) {
  const N = state.gridSize;
  let sig = N;
  for (let i = 0; i < N * N; i++) sig = (Math.imul(sig, 31) + (state.map[(i / N) | 0][i % N].explored && !sees[i] ? 1 : 0)) | 0;
  const c = dimCacheData;
  if (c && c.sig === sig && c.scale === tc.scale && c.N === N && c.tsig === tc.sig) return c;
  const off = (c && c.canvas) || document.createElement('canvas');
  off.width = tc.canvas.width; off.height = tc.canvas.height;
  const main = ctx;
  ctx = off.getContext('2d');
  ctx.setTransform(tc.scale, 0, 0, tc.scale, -tc.x * tc.scale, -tc.y * tc.scale);
  ctx.clearRect(tc.x, tc.y, tc.w, tc.h);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(tc.canvas, 0, 0); ctx.restore();
  ctx.beginPath(); dimPath(sees); ctx.fillStyle = DIM_FILL; ctx.fill();
  ctx = main;
  dimCacheData = { canvas: off, sig, tsig: tc.sig, scale: tc.scale, N, x: tc.x, y: tc.y, w: tc.w, h: tc.h };
  return dimCacheData;
}

// Copy the cache to the screen. At the exact scale this is a straight copy at a
// whole device pixel; otherwise (mid-pinch) it is stretched.
function blitTerrainCache(c) {
  const z = state.camera.zoom, dpr = view.dpr;
  const dx = (view.w / 2 + (c.x + state.camera.x) * z) * dpr, dy = (view.h / 2 + (c.y + state.camera.y) * z) * dpr;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (Math.abs(c.scale - z * dpr) < 1e-6) ctx.drawImage(c.canvas, Math.round(dx), Math.round(dy));
  else ctx.drawImage(c.canvas, dx, dy, c.w * z * dpr, c.h * z * dpr);
  ctx.restore();
}

function drawWaves(cx, cy, v) {
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.35)';
  ctx.lineWidth = 1.2;
  const o = (v % 5) - 2;
  ctx.beginPath();
  ctx.moveTo(cx - 12 + o, cy - 2);
  ctx.quadraticCurveTo(cx - 8 + o, cy - 5, cx - 4 + o, cy - 2);
  ctx.moveTo(cx + 2 - o, cy + 4);
  ctx.quadraticCurveTo(cx + 6 - o, cy + 1, cx + 10 - o, cy + 4);
  ctx.stroke();
}

function drawBorderEdges(cx, cy, faction, edges) {
  const w = TILE_W / 2 - 1.5, h = TILE_H / 2 - 0.75;
  const pts = [[cx, cy - h], [cx + w, cy], [cx, cy + h], [cx - w, cy]];
  const segs = edges.map((on, i) => on && [pts[i], pts[(i + 1) % 4]]).filter(Boolean);
  if (!segs.length) return;
  ctx.lineCap = 'round';
  [[5, 'rgba(0,0,0,0.35)'], [3, faction.color]].forEach(([lw, col]) => {
    ctx.beginPath();
    segs.forEach(([a, b]) => { ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); });
    ctx.lineWidth = lw;
    ctx.strokeStyle = col;
    ctx.stroke();
  });
}

// Selected tile: soft fill + corner brackets (distinct from realm border lines)
function drawSelection(cx, cy) {
  diamondPath(cx, cy);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.fill();
  const w = TILE_W / 2 + 2, h = TILE_H / 2 + 1, k = 0.32;
  const corners = [[cx, cy - h], [cx + w, cy], [cx, cy + h], [cx - w, cy]];
  ctx.lineCap = 'round';
  [[6, 'rgba(0,0,0,0.45)'], [3, '#ffffff']].forEach(([lw, col]) => {
    ctx.beginPath();
    corners.forEach((c, i) => {
      const prev = corners[(i + 3) % 4], next = corners[(i + 1) % 4];
      ctx.moveTo(c[0] + (prev[0] - c[0]) * k, c[1] + (prev[1] - c[1]) * k);
      ctx.lineTo(c[0], c[1]);
      ctx.lineTo(c[0] + (next[0] - c[0]) * k, c[1] + (next[1] - c[1]) * k);
    });
    ctx.lineWidth = lw;
    ctx.strokeStyle = col;
    ctx.stroke();
  });
}

function drawMoveTarget(cx, cy) {
  diamondPath(cx, cy, TILE_W - 8, TILE_H - 4);
  ctx.fillStyle = 'rgba(96, 165, 250, 0.30)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(191, 219, 254, 0.9)';
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx, cy, 4.5, 2.6, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#eff6ff';
  ctx.fill();
}

function drawAttackTarget(cx, cy) {
  diamondPath(cx, cy, TILE_W - 6, TILE_H - 3);
  ctx.fillStyle = 'rgba(239, 68, 68, 0.32)';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#fca5a5';
  ctx.setLineDash([6, 4]);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawTree(x, y, s) {
  ctx.beginPath();
  ctx.ellipse(x + 2, y + 1, 7 * s, 3 * s, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fill();
  ctx.fillStyle = '#6b4423';
  ctx.fillRect(x - 1.5 * s, y - 5 * s, 3 * s, 5 * s);
  const tier = (top, half, base, light, dark) => {
    ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x - half, base); ctx.lineTo(x, base); ctx.closePath(); ctx.fillStyle = light; ctx.fill();
    ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x + half, base); ctx.lineTo(x, base); ctx.closePath(); ctx.fillStyle = dark; ctx.fill();
  };
  tier(y - 16 * s, 8 * s, y - 4 * s, '#3f8f45', '#2e6e35');
  tier(y - 22 * s, 6 * s, y - 11 * s, '#4ea154', '#367b3d');
}

function drawMountainPeak(x, y, hasGold, v) {
  const hgt = 26 + (v % 3) * 3;
  ctx.beginPath();
  ctx.moveTo(x, y - hgt); ctx.lineTo(x - 19, y + 4); ctx.lineTo(x, y + 8); ctx.closePath();
  ctx.fillStyle = '#a3abb8'; ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x, y - hgt); ctx.lineTo(x + 19, y + 4); ctx.lineTo(x, y + 8); ctx.closePath();
  ctx.fillStyle = '#5b6371'; ctx.fill();
  // Snow cap
  ctx.beginPath();
  ctx.moveTo(x, y - hgt); ctx.lineTo(x - 6.5, y - hgt + 11); ctx.lineTo(x - 2, y - hgt + 9); ctx.lineTo(x, y - hgt + 12);
  ctx.lineTo(x + 2.5, y - hgt + 9); ctx.lineTo(x + 6.5, y - hgt + 11); ctx.closePath();
  ctx.fillStyle = '#f8fafc'; ctx.fill();
  if (hasGold) {
    [[-7, -2, 3.4], [5, 0, 3], [-1, 4, 2.6]].forEach(([dx, dy, r]) => {
      ctx.beginPath(); ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2);
      ctx.fillStyle = '#f59e0b'; ctx.fill();
      ctx.beginPath(); ctx.arc(x + dx - r * 0.3, y + dy - r * 0.3, r * 0.45, 0, Math.PI * 2);
      ctx.fillStyle = '#fef3c7'; ctx.fill();
    });
  }
}

function drawHouse(x, y, s) {
  ctx.fillStyle = '#e8d5b0'; ctx.fillRect(x - 6 * s, y - 7 * s, 6 * s, 7 * s);
  ctx.fillStyle = '#cdb68c'; ctx.fillRect(x, y - 7 * s, 6 * s, 7 * s);
  ctx.beginPath(); ctx.moveTo(x - 8 * s, y - 6 * s); ctx.lineTo(x, y - 14 * s); ctx.lineTo(x, y - 6 * s); ctx.closePath(); ctx.fillStyle = '#b45309'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(x + 8 * s, y - 6 * s); ctx.lineTo(x, y - 14 * s); ctx.lineTo(x, y - 6 * s); ctx.closePath(); ctx.fillStyle = '#7c2d12'; ctx.fill();
}

function drawVillage(x, y) {
  ctx.beginPath(); ctx.ellipse(x, y + 1, 15, 6, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.fill();
  drawHouse(x - 7, y - 1, 0.9);
  drawHouse(x + 7, y + 2, 1);
}

// Ancient ruins: a broken arch and toppled pillars in weathered stone
function drawRuins(x, y, v) {
  ctx.beginPath(); ctx.ellipse(x, y + 1, 16, 6.5, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.fill();
  const pillar = (px, py, h) => {
    ctx.fillStyle = '#cbd5e1'; ctx.fillRect(px - 3, py - h, 3, h);
    ctx.fillStyle = '#94a3b8'; ctx.fillRect(px, py - h, 3, h);
    ctx.fillStyle = '#e2e8f0'; ctx.fillRect(px - 3.5, py - h - 2, 7, 2);
  };
  pillar(x - 8, y + 1, 15);
  pillar(x + 6, y - 2, v % 2 ? 9 : 13);
  // Lintel resting on the tall pillar, broken off
  ctx.save(); ctx.translate(x - 8, y - 16); ctx.rotate(0.18);
  ctx.fillStyle = '#e2e8f0'; ctx.fillRect(-4, -3, 13, 3);
  ctx.fillStyle = '#94a3b8'; ctx.fillRect(-4, 0, 13, 1.5);
  ctx.restore();
  // Toppled drum and rubble
  ctx.fillStyle = '#94a3b8'; ctx.beginPath(); ctx.ellipse(x + 2, y + 6, 5, 2.4, -0.3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#cbd5e1'; ctx.beginPath(); ctx.ellipse(x - 1, y + 5, 2.4, 2.2, -0.3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#64748b'; ctx.fillRect(x + 9, y + 3, 3, 2); ctx.fillRect(x - 13, y + 4, 2.5, 2);
  // A glint of something left behind
  ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(x + 1, y - 1, 1.6, 0, Math.PI * 2); ctx.fill();
}

function drawFarm(x, y) {
  ctx.strokeStyle = 'rgba(120, 90, 20, 0.55)';
  ctx.lineWidth = 1.6;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(x - 14 + i * 6, y - 1 + i * 3 - 4);
    ctx.lineTo(x + 2 + i * 6, y + 7 + i * 3 - 4);
    ctx.stroke();
  }
}

function drawCity(x, y, faction, city) {
  const lvl = Math.min(city.level, 5);
  // Platform
  diamondPath(x, y, 46, 23);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fill();
  // Walls (two faces)
  const wallH = 8;
  ctx.fillStyle = faction.color;
  ctx.beginPath(); ctx.moveTo(x - 18, y - 2); ctx.lineTo(x, y + 7); ctx.lineTo(x, y + 7 - wallH); ctx.lineTo(x - 18, y - 2 - wallH); ctx.closePath(); ctx.fill();
  ctx.fillStyle = faction.dark;
  ctx.beginPath(); ctx.moveTo(x + 18, y - 2); ctx.lineTo(x, y + 7); ctx.lineTo(x, y + 7 - wallH); ctx.lineTo(x + 18, y - 2 - wallH); ctx.closePath(); ctx.fill();
  // The town grows around the keep: houses at level 2 and 3 behind it
  if (lvl >= 2) drawHouse(x - 13, y - 4, 0.75);
  if (lvl >= 3) drawHouse(x + 13, y - 4, 0.75);
  // Keep grows with level
  const keepH = 12 + lvl * 4;
  ctx.fillStyle = faction.color;
  ctx.fillRect(x - 8, y - 4 - keepH, 8, keepH);
  ctx.fillStyle = faction.dark;
  ctx.fillRect(x, y - 4 - keepH, 8, keepH);
  if (faction.city) drawKeepRoof(faction, x, y - 4 - keepH, lvl);
  else {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (let i = 0; i < 3; i++) ctx.fillRect(x - 8 + i * 6, y - 7 - keepH, 3.5, 3);
    ctx.fillStyle = faction.color;
    for (let i = 0; i < 3; i++) ctx.fillRect(x - 8 + i * 6, y - 7 - keepH, 3, 3);
  }
  // Door
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 2.5, y - 10, 5, 6);
  // Level 4: a watch tower; level 5+: a garden tree in front
  if (lvl >= 4) {
    ctx.fillStyle = faction.color; ctx.fillRect(x + 11, y - 18, 5, 16);
    ctx.fillStyle = faction.dark; ctx.fillRect(x + 16, y - 18, 3, 16);
    ctx.beginPath(); ctx.moveTo(x + 10, y - 18); ctx.lineTo(x + 14.5, y - 25); ctx.lineTo(x + 20, y - 18); ctx.closePath(); ctx.fillStyle = faction.accent; ctx.fill();
  }
  if (lvl >= 5) drawTree(x - 14, y + 6, 0.7);
  // Walls reward: a grey stone ring in front
  if (city.walls) {
    ctx.strokeStyle = '#9ca3af'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(x - 21, y + 1); ctx.lineTo(x, y + 11); ctx.lineTo(x + 21, y + 1); ctx.stroke();
    ctx.fillStyle = '#d1d5db';
    for (let i = -3; i <= 3; i++) ctx.fillRect(x + i * 6 - 1.5, y + 9 - Math.abs(i) * 3.2 - 3, 3, 3);
  }
  // Banner
  ctx.strokeStyle = '#1f2937'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(x, y - 7 - keepH); ctx.lineTo(x, y - 17 - keepH); ctx.stroke();
  ctx.fillStyle = faction.accent;
  ctx.beginPath(); ctx.moveTo(x, y - 17 - keepH); ctx.lineTo(x + 9, y - 14.5 - keepH); ctx.lineTo(x, y - 12 - keepH); ctx.closePath(); ctx.fill();
  if (city.isCapital) drawIcon('crown', x - 9, y - 16 - keepH, 10, '#fbbf24');
  // Level pips
  for (let i = 0; i < lvl; i++) {
    ctx.beginPath();
    ctx.arc(x - (lvl - 1) * 3.5 + i * 7, y + 13, 2.3, 0, Math.PI * 2);
    ctx.fillStyle = faction.color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

// Each newer realm tops its keep with its own roof: tiered eaves, a pagoda,
// a dome or a spire (the banner pole sits on top as for every city)
function drawKeepRoof(f, x, top, lvl) {
  const dark = f.dark, accent = f.accent;
  ctx.save();
  if (f.city === 'tiered' || f.city === 'pagoda') {
    const tiers = f.city === 'pagoda' ? Math.min(3, 1 + Math.floor(lvl / 2)) : 2;
    for (let i = 0; i < tiers; i++) {
      const w = 13 - i * 3, yy = top - i * 5, lift = f.city === 'pagoda' ? 3 : 2;
      ctx.fillStyle = f.city === 'pagoda' ? accent : dark;
      ctx.beginPath();
      ctx.moveTo(x - w, yy + 1 - lift); ctx.quadraticCurveTo(x - w * 0.6, yy + 1, x - w * 0.4, yy - 1);
      ctx.lineTo(x, yy - 5); ctx.lineTo(x + w * 0.4, yy - 1); ctx.quadraticCurveTo(x + w * 0.6, yy + 1, x + w, yy + 1 - lift);
      ctx.lineTo(x + w * 0.7, yy + 2); ctx.lineTo(x - w * 0.7, yy + 2); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 0.8; ctx.stroke();
      if (f.city === 'tiered') { ctx.fillStyle = '#f8fafc'; ctx.fillRect(x - w * 0.55, yy + 2, w * 1.1, 2); }
    }
  } else if (f.city === 'dome') {
    ctx.fillStyle = accent;
    ctx.beginPath(); ctx.moveTo(x - 8, top); ctx.quadraticCurveTo(x - 9, top - 9, x, top - 12); ctx.quadraticCurveTo(x + 9, top - 9, x + 8, top); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 0.8; ctx.stroke();
    ctx.fillStyle = dark; ctx.fillRect(x - 0.8, top - 15, 1.6, 3.5);
    if (lvl >= 3) [-12, 12].forEach(dx => { ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(x + dx * 0.9, top + 8, 3, Math.PI, 0); ctx.fill(); });
  } else if (f.city === 'spire') {
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.moveTo(x - 8, top); ctx.lineTo(x, top - 14 - lvl); ctx.lineTo(x + 8, top); ctx.closePath(); ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath(); ctx.moveTo(x - 8, top); ctx.lineTo(x, top - 14 - lvl); ctx.lineTo(x, top); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 0.8; ctx.stroke();
  }
  ctx.restore();
}

function drawUnit(x, y, unit, faction) {
  const done = unit.owner === me() && unit.moved && unit.attacked;
  const lunge = unitLunge(unit);
  x += lunge.x; y += lunge.y;
  ctx.save();
  if (done) ctx.globalAlpha = 0.65;
  if (unit.land) drawHull(x, y, faction, 1); // aboard a boat: the token rides in a hull
  if (!unit.land && (unit.type === 'spartan' || unit.type === 'dragon' || unit.type === 'catapult' || unit.type === 'warship' || SOLDIER_SPRITES[unit.type])) {
    drawEliteUnit(x, y, unit, faction);
    ctx.restore();
    return;
  }
  // Shadow
  ctx.beginPath();
  ctx.ellipse(x, y + 1, 13, 5.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fill();
  // Token: realm-coloured disc with a dark rim
  const cy = y - 12;
  ctx.beginPath();
  ctx.arc(x, cy, 12.5, 0, Math.PI * 2);
  ctx.fillStyle = faction.dark;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, cy - 1, 11, 0, Math.PI * 2);
  const g = ctx.createRadialGradient(x - 4, cy - 6, 1, x, cy, 12);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.35, faction.color);
  g.addColorStop(1, faction.color);
  ctx.fillStyle = g;
  ctx.fill();
  drawIcon(UNIT_ICON[unit.type], x, cy - 1, 14, faction.dark);
  drawRealmMark(faction, x, cy - 12.5);
  // Own unit that can still act: bright ring
  if (unit.owner === me() && !unit.moved && !unit.attacked) {
    ctx.beginPath();
    ctx.arc(x, cy - 0.5, 14.5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  drawHealthBar(x, y + 3, unit);
  ctx.restore();
}

function drawHealthBar(x, by, unit) {
  const ratio = Math.max(0, unit.hp / unit.maxHp);
  const bw = 24, bx = x - bw / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillRect(bx - 1, by - 1, bw + 2, 5);
  ctx.fillStyle = ratio > 0.6 ? '#34d399' : (ratio > 0.3 ? '#fbbf24' : '#f87171');
  ctx.fillRect(bx, by, bw * ratio, 3);
  if (unit.veteran) drawIcon('star', bx - 5, by + 1.5, 9, '#fbbf24'); // veteran badge
}

// ---- Elite units: full 2.5D sprites instead of tokens ----
const DRAGON_HOVER = 16; // px the dragon floats above its tile

function readyRing(x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawEliteUnit(x, y, unit, faction) {
  const ready = unit.owner === me() && !unit.moved && !unit.attacked;
  if (SOLDIER_SPRITES[unit.type]) {
    ctx.beginPath();
    ctx.ellipse(x, y + 1, 13, 5.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fill();
    if (ready) readyRing(x, y + 1, 15, 6.5);
    SOLDIER_SPRITES[unit.type](x, y, faction);
    drawHealthBar(x, y + 5, unit);
  } else if (unit.type === 'spartan') {
    ctx.beginPath();
    ctx.ellipse(x, y + 1, 13, 5.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fill();
    if (ready) readyRing(x, y + 1, 15, 6.5);
    drawSpartan(x, y, faction);
    drawHealthBar(x, y + 5, unit);
  } else if (unit.type === 'catapult') {
    ctx.beginPath();
    ctx.ellipse(x, y + 1, 15, 6, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fill();
    if (ready) readyRing(x, y + 1, 17, 7);
    drawCatapult(x, y, faction, unitLunge(unit));
    drawHealthBar(x, y + 5, unit);
  } else if (unit.type === 'warship') {
    if (ready) readyRing(x, y + 1, 19, 7.5);
    drawWarship(x, y, faction);
    drawHealthBar(x, y + 6, unit);
  } else {
    drawDragon(x, y, faction);
    if (ready) readyRing(x, y + 1, 17, 7);
    drawHealthBar(x, y + 5, unit);
  }
}

// Wooden hull with a realm stripe; scale 1 = boat, larger for warships
function drawHull(x, y, f, s) {
  ctx.beginPath();
  ctx.ellipse(x, y + 2, 17 * s, 5 * s, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(186, 230, 253, 0.35)'; // wake
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - 17 * s, y - 5 * s);
  ctx.lineTo(x + 17 * s, y - 5 * s);
  ctx.lineTo(x + 11 * s, y + 2 * s);
  ctx.lineTo(x - 11 * s, y + 2 * s);
  ctx.closePath();
  ctx.fillStyle = '#7c4a26';
  ctx.fill();
  ctx.strokeStyle = '#3f2412'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = f.color;
  ctx.fillRect(x - 14 * s, y - 4.5 * s, 28 * s, 1.8 * s);
}

function drawWarship(x, y, f) {
  drawHull(x, y, f, 1.25);
  // Mast and a realm-coloured sail
  ctx.strokeStyle = '#3f2412'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x, y - 38); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + 1, y - 35); ctx.quadraticCurveTo(x + 17, y - 24, x + 1, y - 10); ctx.closePath();
  ctx.fillStyle = f.color; ctx.fill();
  ctx.strokeStyle = f.dark; ctx.lineWidth = 1; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 1, y - 31); ctx.quadraticCurveTo(x - 12, y - 22, x - 1, y - 13); ctx.closePath();
  ctx.fillStyle = hexToRgba(f.color, 0.75); ctx.fill();
  drawRealmMark(f, x, y - 40);
}

// Harbour: a wooden pier with posts on a water tile
function drawHarbour(x, y) {
  ctx.fillStyle = '#8b5a2b';
  ctx.beginPath();
  ctx.moveTo(x - 20, y - 3); ctx.lineTo(x + 4, y - 15); ctx.lineTo(x + 10, y - 12); ctx.lineTo(x - 14, y); ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#4a2f16'; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = '#4a2f16';
  [[-18, -1], [-8, -6], [2, -11], [-12, 2], [-2, -3], [8, -8]].forEach(([dx, dy]) => ctx.fillRect(x + dx, y + dy, 2, 5));
  drawIcon('anchor', x + 12, y - 2, 10, '#e2e8f0');
}

// Fish: two small silver fish under the surface
function drawFish(x, y, v) {
  ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
  [[-8, -2], [7, 3]].forEach(([dx, dy], i) => {
    const fx = x + dx, fy = y + dy, dir = (v + i) % 2 ? 1 : -1;
    ctx.beginPath(); ctx.ellipse(fx, fy, 4.5, 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(fx - 4 * dir, fy); ctx.lineTo(fx - 7 * dir, fy - 2.5); ctx.lineTo(fx - 7 * dir, fy + 2.5); ctx.closePath(); ctx.fill();
  });
}

// Each realm marks its soldiers with its own crest on top of the token
function drawRealmMark(f, x, y) {
  ctx.save();
  ctx.fillStyle = f.accent || '#fff';
  ctx.strokeStyle = f.dark;
  ctx.lineWidth = 1;
  ctx.beginPath();
  switch (f.id) {
    case 'gondor': // tower crenels
      ctx.rect(x - 4.5, y - 3, 9, 3); ctx.rect(x - 4.5, y - 5, 2.4, 2); ctx.rect(x - 1.2, y - 5, 2.4, 2); ctx.rect(x + 2.1, y - 5, 2.4, 2);
      break;
    case 'rohan': // horse-hair plume
      ctx.moveTo(x - 1, y); ctx.quadraticCurveTo(x + 2, y - 8, x + 8, y - 6); ctx.quadraticCurveTo(x + 3, y - 4, x + 2, y);
      break;
    case 'elves': // leaf
      ctx.moveTo(x, y); ctx.quadraticCurveTo(x - 5, y - 4, x, y - 8); ctx.quadraticCurveTo(x + 5, y - 4, x, y);
      break;
    case 'dwarves': // horns
      ctx.moveTo(x - 3, y - 1); ctx.quadraticCurveTo(x - 8, y - 3, x - 7, y - 8); ctx.quadraticCurveTo(x - 5, y - 4, x - 1, y - 2);
      ctx.moveTo(x + 3, y - 1); ctx.quadraticCurveTo(x + 8, y - 3, x + 7, y - 8); ctx.quadraticCurveTo(x + 5, y - 4, x + 1, y - 2);
      break;
    case 'mordor': // spikes
      ctx.moveTo(x - 5, y); ctx.lineTo(x - 3.5, y - 6); ctx.lineTo(x - 2, y); ctx.lineTo(x, y - 8); ctx.lineTo(x + 2, y); ctx.lineTo(x + 3.5, y - 6); ctx.lineTo(x + 5, y);
      break;
    case 'samurai': // five-petal blossom
      for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / 5; ctx.moveTo(x, y - 4); ctx.arc(x + Math.cos(a) * 2.6, y - 4 + Math.sin(a) * 2.6, 2.1, 0, Math.PI * 2); }
      break;
    case 'indian': // lotus: three petals on a base
      ctx.moveTo(x, y); ctx.quadraticCurveTo(x - 3, y - 4, x, y - 8.5); ctx.quadraticCurveTo(x + 3, y - 4, x, y);
      ctx.moveTo(x, y); ctx.quadraticCurveTo(x - 6, y - 1, x - 6.5, y - 5.5); ctx.quadraticCurveTo(x - 2.5, y - 4, x, y);
      ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 6, y - 1, x + 6.5, y - 5.5); ctx.quadraticCurveTo(x + 2.5, y - 4, x, y);
      break;
    case 'chinese': // jade disc with a hole
      ctx.arc(x, y - 4, 4.6, 0, Math.PI * 2); ctx.moveTo(x + 1.8, y - 4); ctx.arc(x, y - 4, 1.8, 0, Math.PI * 2, true);
      break;
    case 'knights': // a pair of wings
      ctx.moveTo(x, y - 2); ctx.quadraticCurveTo(x - 4, y - 9, x - 8, y - 7); ctx.quadraticCurveTo(x - 5, y - 5, x - 6, y - 2); ctx.quadraticCurveTo(x - 3, y - 3, x, y - 2);
      ctx.moveTo(x, y - 2); ctx.quadraticCurveTo(x + 4, y - 9, x + 8, y - 7); ctx.quadraticCurveTo(x + 5, y - 5, x + 6, y - 2); ctx.quadraticCurveTo(x + 3, y - 3, x, y - 2);
      break;
    default: // star gem
      for (let i = 0; i < 8; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 4, r = i % 2 ? 2 : 4.5;
        ctx.lineTo(x + Math.cos(a) * r, y - 4 + Math.sin(a) * r);
      }
  }
  ctx.closePath();
  ctx.fill('evenodd');
  ctx.stroke();
  ctx.restore();
}

// Siege engine: wheeled timber frame with a throwing arm in realm colours
function drawCatapult(x, y, f, lunge) {
  const wood = '#8b5a2b', woodDark = '#5c3a1a';
  // base beams
  ctx.fillStyle = woodDark;
  ctx.beginPath(); ctx.moveTo(x - 13, y - 4); ctx.lineTo(x + 3, y + 3); ctx.lineTo(x + 13, y - 2); ctx.lineTo(x - 3, y - 9); ctx.closePath(); ctx.fill();
  ctx.fillStyle = wood;
  ctx.beginPath(); ctx.moveTo(x - 13, y - 7); ctx.lineTo(x + 3, y); ctx.lineTo(x + 13, y - 5); ctx.lineTo(x - 3, y - 12); ctx.closePath(); ctx.fill();
  // wheels
  [[-9, -2], [6, 2], [9, -6]].forEach(([dx, dy]) => {
    ctx.beginPath(); ctx.ellipse(x + dx, y + dy, 3.6, 4.2, 0, 0, Math.PI * 2); ctx.fillStyle = '#3b2a1a'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + dx, y + dy, 1.4, 1.6, 0, 0, Math.PI * 2); ctx.fillStyle = '#a16207'; ctx.fill();
  });
  // A-frame uprights in realm colour
  ctx.fillStyle = f.color;
  ctx.fillRect(x - 4, y - 22, 3.5, 14);
  ctx.fillStyle = f.dark;
  ctx.fillRect(x + 1, y - 20, 3.5, 13);
  // throwing arm: swings forward when the engine attacks
  const swing = Math.min(1, Math.hypot(lunge.x, lunge.y) / 4);
  const ang = -2.2 + swing * 1.6;
  const ax = x, ay = y - 19;
  ctx.strokeStyle = wood; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(ax - Math.cos(ang) * 6, ay - Math.sin(ang) * 6); ctx.lineTo(ax + Math.cos(ang) * 17, ay + Math.sin(ang) * 17); ctx.stroke();
  // bucket with a stone
  const bx = ax + Math.cos(ang) * 17, by = ay + Math.sin(ang) * 17;
  ctx.beginPath(); ctx.arc(bx, by, 3.4, 0, Math.PI * 2); ctx.fillStyle = woodDark; ctx.fill();
  if (swing < 0.5) { ctx.beginPath(); ctx.arc(bx, by - 1, 2.2, 0, Math.PI * 2); ctx.fillStyle = '#9ca3af'; ctx.fill(); }
  // counterweight box with the realm accent
  const cx = ax - Math.cos(ang) * 6, cy = ay - Math.sin(ang) * 6;
  ctx.fillStyle = f.accent || '#fbbf24';
  ctx.fillRect(cx - 3.5, cy, 7, 6);
  ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1; ctx.strokeRect(cx - 3.5, cy, 7, 6);
}

// Hoplite: greaves, tunic, big round shield with the realm's chevron, crested helmet, spear
function drawSpartan(x, y, f) {
  // legs
  ctx.fillStyle = '#3b2a1a';
  ctx.fillRect(x - 5, y - 9, 3.5, 8);
  ctx.fillRect(x + 1.5, y - 9, 3.5, 8);
  ctx.fillStyle = '#d4a017';
  ctx.fillRect(x - 5, y - 6, 3.5, 4);
  ctx.fillRect(x + 1.5, y - 6, 3.5, 4);
  // spear behind the body
  ctx.strokeStyle = '#6b4423';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 10, y - 2);
  ctx.lineTo(x + 3, y - 40);
  ctx.stroke();
  ctx.fillStyle = '#e5e7eb';
  ctx.beginPath();
  ctx.moveTo(x + 3, y - 40);
  ctx.lineTo(x + 1.2, y - 34);
  ctx.lineTo(x + 5, y - 34.6);
  ctx.closePath();
  ctx.fill();
  // body: tunic in realm colour with a dark belt
  ctx.fillStyle = f.color;
  ctx.beginPath();
  ctx.moveTo(x - 7, y - 9);
  ctx.lineTo(x + 7, y - 9);
  ctx.lineTo(x + 6, y - 22);
  ctx.lineTo(x - 6, y - 22);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = f.dark;
  ctx.fillRect(x - 6.5, y - 13, 13, 2);
  // head + bronze helmet with cheek guards
  const hy = y - 27;
  const hg = ctx.createLinearGradient(x - 6, hy - 6, x + 6, hy + 6);
  hg.addColorStop(0, '#fde68a');
  hg.addColorStop(0.5, '#d4a017');
  hg.addColorStop(1, '#8a5a00');
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.arc(x, hy, 6, Math.PI, 0);
  ctx.lineTo(x + 6, hy + 5);
  ctx.lineTo(x + 2, hy + 5);
  ctx.lineTo(x + 2, hy + 1);
  ctx.lineTo(x - 2, hy + 1);
  ctx.lineTo(x - 2, hy + 5);
  ctx.lineTo(x - 6, hy + 5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  // crest (realm accent) sweeping front to back
  ctx.fillStyle = f.accent;
  ctx.beginPath();
  ctx.moveTo(x - 7, hy - 3);
  ctx.quadraticCurveTo(x - 2, hy - 14, x + 8, hy - 6);
  ctx.quadraticCurveTo(x + 2, hy - 9, x - 4, hy - 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.stroke();
  // round shield in front (hoplon): bronze rim, realm face, chevron emblem
  const sx = x - 5, sy = y - 15;
  ctx.beginPath();
  ctx.ellipse(sx, sy, 9, 10, 0, 0, Math.PI * 2);
  const rim = ctx.createLinearGradient(sx - 9, sy - 10, sx + 9, sy + 10);
  rim.addColorStop(0, '#fde68a');
  rim.addColorStop(1, '#92400e');
  ctx.fillStyle = rim;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(sx, sy, 7, 8, 0, 0, Math.PI * 2);
  const face = ctx.createRadialGradient(sx - 3, sy - 4, 1, sx, sy, 9);
  face.addColorStop(0, '#ffffff');
  face.addColorStop(0.3, f.color);
  face.addColorStop(1, f.dark);
  ctx.fillStyle = face;
  ctx.fill();
  ctx.strokeStyle = f.accent === '#1c1917' ? '#fde68a' : f.accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sx - 4, sy + 3);
  ctx.lineTo(sx, sy - 3);
  ctx.lineTo(sx + 4, sy + 3);
  ctx.stroke();
}

// Dragon: hovering body in realm colour, membrane wings, curled tail, horned head, glowing eye.
// Its shadow stays on the tile so the height reads clearly.
function drawDragon(x, y, f) {
  ctx.beginPath();
  ctx.ellipse(x, y + 1, 18, 6, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fill();
  const by = y - DRAGON_HOVER - 12;
  // far wing (darker): membrane with a scalloped trailing edge
  ctx.fillStyle = f.dark;
  ctx.beginPath();
  ctx.moveTo(x - 3, by - 4);
  ctx.quadraticCurveTo(x - 10, by - 24, x - 24, by - 30);
  ctx.quadraticCurveTo(x - 22, by - 22, x - 26, by - 16);
  ctx.quadraticCurveTo(x - 20, by - 16, x - 20, by - 10);
  ctx.quadraticCurveTo(x - 14, by - 11, x - 12, by - 4);
  ctx.quadraticCurveTo(x - 8, by - 6, x - 6, by + 1);
  ctx.closePath();
  ctx.fill();
  // tail
  ctx.strokeStyle = f.dark;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 8, by + 4);
  ctx.quadraticCurveTo(x - 20, by + 12, x - 16, by + 18);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.strokeStyle = f.color;
  ctx.stroke();
  ctx.fillStyle = f.accent === '#1c1917' ? '#fca5a5' : f.accent;
  ctx.beginPath();
  ctx.moveTo(x - 16, by + 18);
  ctx.lineTo(x - 20, by + 21);
  ctx.lineTo(x - 13, by + 22);
  ctx.closePath();
  ctx.fill();
  // body
  const bg = ctx.createRadialGradient(x - 3, by - 4, 2, x, by, 15);
  bg.addColorStop(0, '#ffffff');
  bg.addColorStop(0.25, f.color);
  bg.addColorStop(1, f.dark);
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.ellipse(x, by, 12, 8, -0.2, 0, Math.PI * 2);
  ctx.fill();
  // belly scales
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(x - 3 + i * 4, by + 4, 2.5, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }
  // neck and head (facing right)
  ctx.fillStyle = f.color;
  ctx.beginPath();
  ctx.moveTo(x + 6, by - 5);
  ctx.quadraticCurveTo(x + 12, by - 14, x + 13, by - 20);
  ctx.lineTo(x + 18, by - 18);
  ctx.quadraticCurveTo(x + 15, by - 10, x + 10, by + 1);
  ctx.closePath();
  ctx.fill();
  const hx = x + 16, hy = by - 21;
  ctx.fillStyle = f.color;
  ctx.beginPath();
  ctx.moveTo(hx - 5, hy - 3);
  ctx.lineTo(hx + 3, hy - 4);
  ctx.lineTo(hx + 10, hy);
  ctx.lineTo(hx + 3, hy + 3.5);
  ctx.lineTo(hx - 4, hy + 3);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = f.dark;
  ctx.lineWidth = 1;
  ctx.stroke();
  // horns
  ctx.strokeStyle = '#f5f5f4';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(hx - 3, hy - 3);
  ctx.lineTo(hx - 8, hy - 9);
  ctx.moveTo(hx, hy - 3.5);
  ctx.lineTo(hx - 3, hy - 10);
  ctx.stroke();
  // eye
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(hx + 2, hy - 0.8, 1.4, 0, Math.PI * 2);
  ctx.fill();
  // near wing (realm colour, dark ribs, scalloped edge)
  const wg = ctx.createLinearGradient(x, by - 36, x - 6, by + 2);
  wg.addColorStop(0, f.color);
  wg.addColorStop(1, f.dark);
  ctx.fillStyle = wg;
  ctx.beginPath();
  ctx.moveTo(x + 2, by - 4);
  ctx.quadraticCurveTo(x + 4, by - 26, x + 2, by - 40);
  ctx.quadraticCurveTo(x - 4, by - 30, x - 12, by - 30);
  ctx.quadraticCurveTo(x - 10, by - 22, x - 16, by - 18);
  ctx.quadraticCurveTo(x - 10, by - 15, x - 11, by - 8);
  ctx.quadraticCurveTo(x - 6, by - 9, x - 4, by - 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = f.dark;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + 1, by - 5);
  ctx.lineTo(x - 12, by - 30);
  ctx.moveTo(x, by - 5);
  ctx.lineTo(x - 16, by - 18);
  ctx.moveTo(x, by - 5);
  ctx.lineTo(x - 11, by - 8);
  ctx.stroke();
}
