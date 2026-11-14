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

function centerCameraOnCapital() {
  const cap = state.cities.find(c => c.owner === 0) || state.cities[0];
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

function drawDiamond(cx, cy, w, h, topColor, leftColor, rightColor, depth = 10) {
  // Top face
  ctx.beginPath();
  ctx.moveTo(cx, cy - h / 2);
  ctx.lineTo(cx + w / 2, cy);
  ctx.lineTo(cx, cy + h / 2);
  ctx.lineTo(cx - w / 2, cy);
  ctx.closePath();
  ctx.fillStyle = topColor;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();

  if (depth > 0) {
    // Left side
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, cy);
    ctx.lineTo(cx, cy + h / 2);
    ctx.lineTo(cx, cy + h / 2 + depth);
    ctx.lineTo(cx - w / 2, cy + depth);
    ctx.closePath();
    ctx.fillStyle = leftColor;
    ctx.fill();

    // Right side
    ctx.beginPath();
    ctx.moveTo(cx + w / 2, cy);
    ctx.lineTo(cx, cy + h / 2);
    ctx.lineTo(cx, cy + h / 2 + depth);
    ctx.lineTo(cx + w / 2, cy + depth);
    ctx.closePath();
    ctx.fillStyle = rightColor;
    ctx.fill();
  }
}

function renderLoop() {
  if (needsRender) {
    needsRender = false;
    drawFrame();
  }
  requestAnimationFrame(renderLoop);
}

function drawFrame() {
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.fillStyle = '#07090e';
  ctx.fillRect(0, 0, view.w, view.h);
  if (state.map.length === 0) return;

  ctx.save();
  ctx.translate(view.w / 2, view.h / 2);
  ctx.scale(state.camera.zoom, state.camera.zoom);
  ctx.translate(state.camera.x, state.camera.y);

  const N = state.gridSize;
  const key = (x, y) => y * N + x;
  const unitAt = new Map(state.units.map(u => [key(u.x, u.y), u]));
  const cityAt = new Map(state.cities.map(c => [key(c.x, c.y), c]));
  const moves = new Set(state.validMoves.map(m => key(m.x, m.y)));
  const attacks = new Set(state.validAttacks.map(a => key(a.x, a.y)));

  // Visible world rectangle (with a margin for tall props) for culling
  const z = state.camera.zoom;
  const minX = -view.w / 2 / z - state.camera.x - TILE_W, maxX = view.w / 2 / z - state.camera.x + TILE_W;
  const minY = -view.h / 2 / z - state.camera.y - TILE_H, maxY = view.h / 2 / z - state.camera.y + TILE_H * 2;

  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const tile = state.map[y][x];
      const pos = gridToScreen(x, y);
      if (pos.x < minX || pos.x > maxX || pos.y < minY || pos.y > maxY) continue;

      if (!tile.explored) {
        drawDiamond(pos.x, pos.y + 4, TILE_W, TILE_H, '#161922', '#0f1117', '#0b0d12', 8);
        continue;
      }

      // Determine tile colors & elevation
      let top = '#4ade80', left = '#22c55e', right = '#16a34a', depth = 10;
      const yOff = tileYOffset(tile);
      if (tile.terrain === TERRAIN.WATER) {
        top = '#0284c7'; left = '#0369a1'; right = '#075985'; depth = 4;
      } else if (tile.terrain === TERRAIN.FOREST) {
        top = '#22c55e'; left = '#15803d'; right = '#166534'; depth = 11;
      } else if (tile.terrain === TERRAIN.MOUNTAIN) {
        top = '#9ca3af'; left = '#6b7280'; right = '#4b5563'; depth = 14;
      } else if (tile.terrain === TERRAIN.ASHLAND) {
        top = '#44403c'; left = '#292524'; right = '#1c1917'; depth = 11;
      }

      drawDiamond(pos.x, pos.y + yOff, TILE_W, TILE_H, top, left, right, depth);

      // Faction Territory Border Tint
      if (tile.owner !== null) {
        const fColor = state.players[tile.owner].faction.color;
        ctx.beginPath();
        ctx.moveTo(pos.x, pos.y + yOff - TILE_H / 2);
        ctx.lineTo(pos.x + TILE_W / 2, pos.y + yOff);
        ctx.lineTo(pos.x, pos.y + yOff + TILE_H / 2);
        ctx.lineTo(pos.x - TILE_W / 2, pos.y + yOff);
        ctx.closePath();
        ctx.strokeStyle = fColor;
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }

      // Selected / Move / Attack Highlights
      if (state.selectedTile && state.selectedTile.x === x && state.selectedTile.y === y) {
        drawHighlight(pos.x, pos.y + yOff, 'rgba(255, 255, 255, 0.35)', '#ffffff');
      }
      if (moves.has(key(x, y))) {
        drawHighlight(pos.x, pos.y + yOff, 'rgba(59, 130, 246, 0.42)', '#60a5fa');
      }
      if (attacks.has(key(x, y))) {
        drawHighlight(pos.x, pos.y + yOff, 'rgba(239, 68, 68, 0.48)', '#f87171');
      }

      // 2.5D Terrain Props
      if (tile.terrain === TERRAIN.FOREST) {
        drawTree(pos.x - 7, pos.y + yOff - 2);
        drawTree(pos.x + 8, pos.y + yOff + 2);
      } else if (tile.terrain === TERRAIN.MOUNTAIN) {
        drawMountainPeak(pos.x, pos.y + yOff, tile.hasGold);
      } else if (tile.hasVillage) {
        drawVillage(pos.x, pos.y + yOff);
      } else if (tile.farm) {
        drawFarm(pos.x, pos.y + yOff);
      }

      const city = cityAt.get(key(x, y));
      if (city) drawCity(pos.x, pos.y + yOff, state.players[city.owner].faction, city.level);

      const unit = unitAt.get(key(x, y));
      if (unit) drawUnit(pos.x, pos.y + yOff, unit, state.players[unit.owner].faction);
    }
  }

  ctx.restore();
}

function drawHighlight(cx, cy, fill, stroke) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - TILE_H / 2);
  ctx.lineTo(cx + TILE_W / 2, cy);
  ctx.lineTo(cx, cy + TILE_H / 2);
  ctx.lineTo(cx - TILE_W / 2, cy);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawTree(x, y) {
  ctx.fillStyle = '#78350f';
  ctx.fillRect(x - 2, y - 6, 4, 6);
  ctx.beginPath();
  ctx.moveTo(x, y - 20);
  ctx.lineTo(x + 8, y - 6);
  ctx.lineTo(x - 8, y - 6);
  ctx.closePath();
  ctx.fillStyle = '#15803d';
  ctx.fill();
}

function drawMountainPeak(x, y, hasGold) {
  // Main 2.5D Pyramid Peak
  ctx.beginPath();
  ctx.moveTo(x, y - 26);
  ctx.lineTo(x + 18, y + 3);
  ctx.lineTo(x, y + 7);
  ctx.closePath();
  ctx.fillStyle = '#4b5563';
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(x, y - 26);
  ctx.lineTo(x - 18, y + 3);
  ctx.lineTo(x, y + 7);
  ctx.closePath();
  ctx.fillStyle = '#9ca3af';
  ctx.fill();

  // Snow Cap
  ctx.beginPath();
  ctx.moveTo(x, y - 26);
  ctx.lineTo(x + 6, y - 16);
  ctx.lineTo(x, y - 14);
  ctx.lineTo(x - 6, y - 16);
  ctx.closePath();
  ctx.fillStyle = '#f9fafb';
  ctx.fill();

  // 50% Southwest Mountain Gold Ore Veins
  if (hasGold) {
    ctx.fillStyle = '#fbbf24';
    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(x - 6, y - 5, 3.2, 0, Math.PI * 2);
    ctx.arc(x + 5, y - 3, 2.8, 0, Math.PI * 2);
    ctx.arc(x - 1, y + 1, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
}

function drawFarm(x, y) {
  // Golden crop rows following the tile's isometric axis
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(x - 12 + i * 5, y - 4 + i * 2.5 - 2);
    ctx.lineTo(x + 2 + i * 5, y + 3 + i * 2.5 - 2);
    ctx.stroke();
  }
}

function drawVillage(x, y) {
  ctx.fillStyle = '#d97706';
  ctx.fillRect(x - 7, y - 8, 14, 9);
  ctx.beginPath();
  ctx.moveTo(x, y - 15);
  ctx.lineTo(x + 9, y - 8);
  ctx.lineTo(x - 9, y - 8);
  ctx.closePath();
  ctx.fillStyle = '#92400e';
  ctx.fill();
}

function drawCity(x, y, faction, level) {
  const h = 12 + level * 3;
  ctx.fillStyle = faction.color;
  ctx.fillRect(x - 11, y - h, 22, h);
  ctx.fillStyle = faction.accent;
  ctx.fillRect(x - 13, y - h - 4, 26, 5);
}

function drawUnit(x, y, unit, faction) {
  // Base Pedestal
  ctx.beginPath();
  ctx.ellipse(x, y - 2, 11, 6, 0, 0, Math.PI * 2);
  ctx.fillStyle = faction.color;
  ctx.fill();
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Unit Icon
  ctx.font = '16px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(unit.icon, x, y - 8);

  // HP Badge
  ctx.fillStyle = 'rgba(0,0,0,0.75)';
  ctx.fillRect(x - 10, y - 28, 20, 10);
  ctx.fillStyle = unit.moved && unit.attacked ? '#9ca3af' : '#34d399';
  ctx.font = 'bold 9px sans-serif';
  ctx.fillText(unit.hp, x, y - 20);
}
