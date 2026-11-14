// ==========================================
// 9b. PASS-AND-PLAY (several humans on one device)
// ==========================================
// Each human keeps their own fog of war. tile.explored always holds the fog of
// the player whose turn it is; at a handoff it is stored in state.fog[pid] and
// the next player's fog is put back. The handoff screen is opaque, so the next
// player never sees the previous player's board.
function storeFog(pid) {
  state.fog = state.fog || {};
  state.fog[pid] = state.map.map(row => row.map(t => (t.explored ? '1' : '0')).join('')).join('');
}

function loadFog(pid) {
  const bits = state.fog && state.fog[pid];
  const N = state.gridSize;
  state.map.forEach((row, y) => row.forEach((t, x) => { t.explored = bits ? bits[y * N + x] === '1' : false; }));
}

function beginHandoff(pid) {
  storeFog(me());
  state.current = pid;
  loadFog(pid);
  revealFog(pid);
  state.handoff = true;
  showHandoff();
}

function showHandoff() {
  const p = state.players[me()];
  const crest = document.getElementById('handoff-crest');
  crest.innerHTML = icon(UNIT_ICON[p.faction.startUnit]);
  crest.style.setProperty('--realm', p.faction.color);
  crest.style.setProperty('--realm-dark', p.faction.dark);
  document.getElementById('handoff-title').textContent = p.faction.name;
  document.getElementById('handoff-desc').textContent = `Turn ${state.turn}. Everyone else, please look away.`;
  document.getElementById('handoff-screen').style.display = 'flex';
  document.getElementById('hud').style.display = 'none';
  hideTurnSummary();
}

document.getElementById('btn-handoff-ready').onclick = () => {
  state.handoff = false;
  document.getElementById('handoff-screen').style.display = 'none';
  document.getElementById('hud').style.display = 'flex';
  centerCameraOnCapital();
  updateHUD();
  renderSelectionPanel();
  saveGame();
  startPlayerTurn();
};
