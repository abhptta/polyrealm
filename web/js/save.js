// ==========================================
// 9. SAVE / LOAD (localStorage, survives closing the app)
// ==========================================
// Format history (bump SAVE_VERSION and add a step to MIGRATIONS when the shape changes):
//   v1  first release
//   v2  adds game settings (difficulty, mode) and per-player research (techs).
//       v1 games get every tech that matched the v1 rules, so nothing they had is taken away.
const SAVE_VERSION = 2;
const MIGRATIONS = {
  1: d => ({ ...d, v: 2, settings: { difficulty: 'normal', mode: 'domination' }, players: d.players.map(p => ({ ...p, techs: ['farming', 'riding', 'chivalry', 'archery', 'forestry', 'mining'] })) })
};

function saveGame() {
  if (!state.map.length) return;
  const data = {
    v: SAVE_VERSION,
    gridSize: state.gridSize,
    mapMode: state.mapMode,
    turn: state.turn,
    gameOver: state.gameOver,
    settings: state.settings,
    map: state.map,
    units: state.units,
    cities: state.cities,
    players: state.players.map(p => ({ id: p.id, factionId: p.faction.id, isHuman: p.isHuman, gold: p.gold, alive: p.alive, techs: p.techs, provoked: !!p.provoked, goldMark: p.goldMark, startBonus: !!p.startBonus })),
    stats: state.stats || null,
    tieSalt: state.tieSalt || 0,
    crown: state.crown || null,
    current: state.current || 0,
    handoff: !!state.handoff,
    fog: state.fog || null,
    aiSeen: packSeen(),
    camera: state.camera
  };
  try {
    localStorage.setItem(APP_CONFIG.SAVE_KEY, JSON.stringify(data));
  } catch (e) {
    showToast(t('toast.saveFail'));
  }
}

// Bring any older save up to SAVE_VERSION. Returns null for unknown versions.
function migrateSave(data) {
  if (!data || typeof data.v !== 'number' || data.v > SAVE_VERSION) return null;
  while (data.v < SAVE_VERSION) {
    if (!MIGRATIONS[data.v]) return null;
    data = MIGRATIONS[data.v](data);
  }
  return data;
}

// Returns a list of problems; an empty list means the save is safe to load.
function validateSave(d) {
  const problems = [];
  const isInt = n => Number.isInteger(n);
  if (!isInt(d.gridSize) || d.gridSize < 8 || d.gridSize > 64) problems.push('gridSize');
  const N = d.gridSize;
  if (!Array.isArray(d.map) || d.map.length !== N || d.map.some(r => !Array.isArray(r) || r.length !== N ||
      r.some(t => !t || !Object.values(TERRAIN).includes(t.terrain)))) problems.push('map');
  if (!Array.isArray(d.players) || d.players.length < 2 ||
      d.players.some((p, i) => !p || p.id !== i || !FACTIONS.some(f => f.id === p.factionId) || !isInt(p.gold) || !Array.isArray(p.techs) || p.techs.some(t => !TECHS[t]))) problems.push('players');
  const owners = Array.isArray(d.players) ? d.players.length : 0;
  const onMap = o => o && isInt(o.x) && isInt(o.y) && o.x >= 0 && o.y >= 0 && o.x < N && o.y < N && isInt(o.owner) && o.owner >= 0 && o.owner < owners;
  if (!Array.isArray(d.units) || d.units.some(u => !onMap(u) || !UNIT_TYPES[u.type] || !(u.hp > 0))) problems.push('units');
  else d.units.forEach(u => { // skills always follow the rules, not the save
    if (u.land) { u.land.skills = UNIT_TYPES[u.type].skills || []; u.skills = []; } else u.skills = UNIT_TYPES[u.type].skills || [];
  });
  if (!Array.isArray(d.cities) || d.cities.some(c => !onMap(c) || !isInt(c.level) || (c.pendingRewards && !Array.isArray(c.pendingRewards)))) problems.push('cities');
  if (d.settings && d.settings.mode && !['domination', 'chronicle', 'dominion'].includes(d.settings.mode)) problems.push('settings');
  if (!isInt(d.turn) || d.turn < 1) problems.push('turn');
  if (d.current != null && (!isInt(d.current) || !Array.isArray(d.players) || !d.players[d.current] || !d.players[d.current].isHuman)) problems.push('current');
  return problems;
}

// Corrupt saves are moved aside (never silently deleted) so they can be inspected.
let saveProblem = null;
function readSave() {
  const raw = localStorage.getItem(APP_CONFIG.SAVE_KEY);
  if (raw === null) return null;
  let data = null;
  try { data = migrateSave(JSON.parse(raw)); } catch (e) { data = null; }
  const problems = data ? validateSave(data) : ['unreadable'];
  if (problems.length) {
    try { localStorage.setItem(APP_CONFIG.SAVE_KEY + '.damaged', raw); } catch (e) { /* storage full: keep going */ }
    localStorage.removeItem(APP_CONFIG.SAVE_KEY);
    saveProblem = problems.join(', ');
    return null;
  }
  return data;
}

function savedGameInfo() {
  const data = readSave();
  if (!data || data.gameOver) return null;
  const f = FACTIONS.find(f => f.id === data.players[0].factionId);
  return { turn: data.turn, faction: f.name };
}

function loadGame() {
  if (typeof hideTip === 'function') hideTip();
  const data = readSave();
  if (!data) return false;
  Object.assign(state, {
    gridSize: data.gridSize,
    mapMode: data.mapMode,
    turn: data.turn,
    gameOver: data.gameOver,
    settings: { ...DEFAULT_SETTINGS, ...data.settings },
    map: data.map,
    units: data.units,
    cities: data.cities,
    players: data.players.map(p => ({ ...p, faction: FACTIONS.find(f => f.id === p.factionId) })),
    camera: data.camera || state.camera,
    current: data.current || 0,
    handoff: !!data.handoff,
    fog: data.fog || null,
    aiSeen: unpackSeen(data.aiSeen, data.gridSize),
    stats: data.stats && Array.isArray(data.stats.players) && data.stats.players.length === data.players.length && Array.isArray(data.stats.history) ? data.stats : newStats(data.players.length),
    tieSalt: Number(data.tieSalt) || 0,
    crown: data.crown && Array.isArray(data.crown.tiles) && data.crown.tiles.length ? data.crown : null,
    winner: null,
    selectedTile: null,
    selectedUnit: null,
    validMoves: [],
    validAttacks: []
  });
  updateHUD();
  renderSelectionPanel();
  if (state.handoff) showHandoff(); // never reveal a pass-and-play board before the right player is ready
  else showToast(t('toast.welcomeBack', { n: state.turn }));
  return true;
}

// iOS may kill the app in the background without warning: save when hidden.
document.addEventListener('visibilitychange', () => { if (document.hidden) saveGame(); });
window.addEventListener('pagehide', saveGame);
