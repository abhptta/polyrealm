// ==========================================
// 9. SAVE / LOAD (localStorage, survives closing the app)
// ==========================================
function saveGame() {
  if (!state.map.length) return;
  const data = {
    v: 1,
    gridSize: state.gridSize,
    mapMode: state.mapMode,
    turn: state.turn,
    gameOver: state.gameOver,
    map: state.map,
    units: state.units,
    cities: state.cities,
    players: state.players.map(p => ({ id: p.id, factionId: p.faction.id, isHuman: p.isHuman, gold: p.gold, alive: p.alive })),
    camera: state.camera
  };
  try {
    localStorage.setItem(APP_CONFIG.SAVE_KEY, JSON.stringify(data));
  } catch (e) {
    showToast('Could not save the game (storage full?)');
  }
}

function readSave() {
  try {
    const data = JSON.parse(localStorage.getItem(APP_CONFIG.SAVE_KEY));
    return data && data.v === 1 ? data : null;
  } catch (e) {
    return null;
  }
}

function savedGameInfo() {
  const data = readSave();
  if (!data || data.gameOver) return null;
  const f = FACTIONS.find(f => f.id === data.players[0].factionId);
  return { turn: data.turn, faction: f ? f.name : '?' };
}

function loadGame() {
  const data = readSave();
  if (!data) return false;
  Object.assign(state, {
    gridSize: data.gridSize,
    mapMode: data.mapMode,
    turn: data.turn,
    gameOver: data.gameOver,
    map: data.map,
    units: data.units,
    cities: data.cities,
    players: data.players.map(p => ({ ...p, faction: FACTIONS.find(f => f.id === p.factionId) })),
    camera: data.camera || state.camera,
    selectedTile: null,
    selectedUnit: null,
    validMoves: [],
    validAttacks: []
  });
  updateHUD();
  renderSelectionPanel();
  showToast(`Welcome back — turn ${state.turn}`);
  return true;
}

// iOS may kill the app in the background without warning: save when hidden.
document.addEventListener('visibilitychange', () => { if (document.hidden) saveGame(); });
window.addEventListener('pagehide', saveGame);
