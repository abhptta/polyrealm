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

function screenToGrid(sx, sy) {
  const wx = (sx - canvas.width / 2) / state.camera.zoom - state.camera.x;
  const wy = (sy - canvas.height / 2) / state.camera.zoom - state.camera.y;
  const gx = Math.floor((wx / (TILE_W / 2) + wy / (TILE_H / 2)) / 2);
  const gy = Math.floor((wy / (TILE_H / 2) - wx / (TILE_W / 2)) / 2);
  return { x: gx, y: gy };
}

function centerCameraOnCapital() {
  const cap = state.cities.find(c => c.owner === 0) || state.cities[0];
  if (!cap) return;
  const pos = gridToScreen(cap.x, cap.y);
  state.camera.x = -pos.x;
  state.camera.y = -pos.y;
  state.camera.zoom = 1.05;
}

document.getElementById('btn-center').onclick = centerCameraOnCapital;

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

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
  ctx.fillStyle = '#07090e';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (state.map.length > 0) {
    ctx.save();
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.scale(state.camera.zoom, state.camera.zoom);
    ctx.translate(state.camera.x, state.camera.y);

    const N = state.gridSize;
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const tile = state.map[y][x];
        const pos = gridToScreen(x, y);

        if (!tile.explored) {
          drawDiamond(pos.x, pos.y + 4, TILE_W, TILE_H, '#161922', '#0f1117', '#0b0d12', 8);
          continue;
        }

        // Determine tile colors & elevation
        let top = '#4ade80', left = '#22c55e', right = '#16a34a', depth = 10, yOff = 0;
        if (tile.terrain === TERRAIN.WATER) {
          top = '#0284c7'; left = '#0369a1'; right = '#075985'; depth = 4; yOff = 5;
        } else if (tile.terrain === TERRAIN.FOREST) {
          top = '#22c55e'; left = '#15803d'; right = '#166534'; depth = 11; yOff = -1;
        } else if (tile.terrain === TERRAIN.MOUNTAIN) {
          top = '#9ca3af'; left = '#6b7280'; right = '#4b5563'; depth = 14; yOff = -3;
        } else if (tile.terrain === TERRAIN.ASHLAND) {
          top = '#44403c'; left = '#292524'; right = '#1c1917'; depth = 11; yOff = -1;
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
        if (state.validMoves.some(m => m.x === x && m.y === y)) {
          drawHighlight(pos.x, pos.y + yOff, 'rgba(59, 130, 246, 0.42)', '#60a5fa');
        }
        if (state.validAttacks.some(a => a.x === x && a.y === y)) {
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
        }

        // City Structure
        const city = getCityAt(x, y);
        if (city) {
          drawCity(pos.x, pos.y + yOff, state.players[city.owner].faction, city.level);
        }

        // Unit Sprite
        const unit = getUnitAt(x, y);
        if (unit) {
          drawUnit(pos.x, pos.y + yOff, unit, state.players[unit.owner].faction);
        }
      }
    }

    ctx.restore();
  }

  requestAnimationFrame(renderLoop);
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
