'use strict';
/* exported DOMINION, placeCrown, crownHolder, updateCrown, crownText, drawCrownStone, drawCrownMark, crownActive, onCrown */
// ==========================================
// 9f. DOMINION MODE: hold the Crown Stone
// ==========================================
// A third way to win: from turn DOMINION.opens, the realm that alone has units on
// the crown tiles at the end of DOMINION.rounds rounds in a row wins. Conquest
// still wins too. The crown sits in the middle of the board; on the Great Wall it
// is the pass itself, so both sides must fight for the only road.
const DOMINION = { opens: 10, rounds: 6 };

const crownActive = () => !!(state.crown && state.turn >= DOMINION.opens);
const onCrown = (x, y) => !!(state.crown && state.crown.tiles.some(t => t.x === x && t.y === y));

function placeCrown() {
  state.crown = null;
  state.map.forEach(row => row.forEach(t => { delete t.crown; delete t.crownStone; }));
  if (state.settings.mode !== 'dominion') return;
  const N = state.gridSize;
  const premade = PREMADE_MAPS[state.mapMode];
  let tiles;
  if (premade && premade.crown) {
    tiles = premade.crown.map(([x, y]) => ({ x, y }));
  } else {
    // The land tile nearest the centre (ties broken without direction), and the open land around it
    const c = (N - 1) / 2;
    const open = (x, y) => inBounds(x, y) && !isWater(x, y) && !state.map[y][x].ridge && !getCityAt(x, y) && !state.map[y][x].hasVillage && !state.map[y][x].cityRuin;
    let best = null;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (!open(x, y)) continue;
      const d = Math.hypot(x - c, y - c) + pseudoNoise(x, y, state.tieSalt || 0) * 0.01;
      if (!best || d < best.d) best = { x, y, d };
    }
    if (!best) return;
    tiles = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (open(best.x + dx, best.y + dy)) tiles.push({ x: best.x + dx, y: best.y + dy });
  }
  tiles.forEach(t => { state.map[t.y][t.x].crown = true; });
  // The stone itself: the middle tile (the two middle tiles of the Great Wall pass)
  const mid = tiles.length === 4 ? [tiles[1], tiles[2]] : [tiles[Math.floor(tiles.length / 2)]];
  mid.forEach(t => { state.map[t.y][t.x].crownStone = true; });
  state.crown = { tiles, holder: null, held: 0, winner: null };
}

// The realm that alone has units on the crown, or null (empty or contested)
function crownHolder() {
  if (!state.crown) return null;
  const owners = new Set(state.units.filter(u => onCrown(u.x, u.y) && state.players[u.owner].alive).map(u => u.owner));
  return owners.size === 1 ? [...owners][0] : null;
}

// End of a round: count the hold, announce changes, and end the game at DOMINION.rounds
function updateCrown() {
  const c = state.crown;
  if (!c || state.gameOver || c.winner != null || !crownActive()) return;
  const h = crownHolder();
  const name = pid => state.players[pid].faction.name;
  if (h != null && h === c.holder) c.held++;
  else {
    if (c.holder != null) state.players.forEach(p => logEvent(p.id, 'crown', t('event.crownLost', { name: name(c.holder) }), p.id === c.holder ? 'bad' : 'good'));
    c.holder = h; c.held = h == null ? 0 : 1;
    if (h != null) state.players.forEach(p => logEvent(p.id, 'crown', t('event.crownHold', { name: name(h), held: 1, rounds: DOMINION.rounds }), p.id === h ? 'good' : 'bad'));
  }
  if (h != null && c.held > 1 && c.held < DOMINION.rounds) state.players.forEach(p => logEvent(p.id, 'crown', t('event.crownHold', { name: name(h), held: c.held, rounds: DOMINION.rounds }), p.id === h ? 'good' : 'bad'));
  if (h != null && c.held >= DOMINION.rounds) {
    c.winner = h;
    if (state.simulation) return; // AI-vs-AI runs read crown.winner
    state.winner = h;
    state.gameOver = hotseat() ? (state.players[h].isHuman ? 'victory' : 'defeat') : (h === 0 ? 'victory' : 'defeat');
  }
}

// HUD and goal line
function crownText() {
  const c = state.crown;
  if (!c) return '';
  if (!crownActive()) return t('crown.wakes', { n: DOMINION.opens });
  if (c.holder == null) return t('crown.empty');
  return t('crown.held', { name: state.players[c.holder].faction.name, held: c.held, rounds: DOMINION.rounds });
}

// Sprite: a standing stone with a gold crown carved on it, on a round dais
function drawCrownStone(x, y) {
  ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
  ctx.beginPath(); ctx.ellipse(x, y + 2, 15, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#94a3b8';
  ctx.beginPath(); ctx.ellipse(x, y + 2, 9, 4.2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#64748b';
  ctx.beginPath(); ctx.moveTo(x - 5, y + 2); ctx.lineTo(x - 4, y - 16); ctx.quadraticCurveTo(x, y - 20, x + 4, y - 16); ctx.lineTo(x + 5, y + 2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#cbd5e1';
  ctx.beginPath(); ctx.moveTo(x - 5, y + 2); ctx.lineTo(x - 4, y - 16); ctx.quadraticCurveTo(x - 2, y - 18.5, x, y - 18.8); ctx.lineTo(x, y + 2); ctx.closePath(); ctx.fill();
  // Carved crown
  ctx.fillStyle = '#facc15';
  ctx.beginPath(); ctx.moveTo(x - 3, y - 7); ctx.lineTo(x - 3, y - 11); ctx.lineTo(x - 1.5, y - 9); ctx.lineTo(x, y - 12); ctx.lineTo(x + 1.5, y - 9); ctx.lineTo(x + 3, y - 11); ctx.lineTo(x + 3, y - 7); ctx.closePath(); ctx.fill();
}

// Crown ground: gold markers at the tile's corners
function drawCrownMark(x, y) {
  ctx.fillStyle = 'rgba(250, 204, 21, 0.85)';
  [[-20, 0], [20, 0], [0, -10], [0, 10]].forEach(([dx, dy]) => { ctx.beginPath(); ctx.ellipse(x + dx * 0.7, y + dy * 0.7, 1.8, 1, 0, 0, Math.PI * 2); ctx.fill(); });
}
