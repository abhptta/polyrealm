// ==========================================
// 8. SCREENS & APP START
// ==========================================
const $ = id => document.getElementById(id);

function showScreen(id) {
  ['launcher-screen', 'setup-screen', 'gameover-screen'].forEach(s => {
    $(s).style.display = s === id ? 'flex' : 'none';
  });
  $('hud').style.display = (id === null || id === 'gameover-screen') && state.map.length ? 'flex' : 'none';
  if (id === 'launcher-screen') $('launcher-screen').style.opacity = '1';
}

function refreshLauncher() {
  const info = savedGameInfo();
  $('btn-continue').style.display = info ? '' : 'none';
  $('launcher-status').textContent = info ? `Saved: ${info.faction}, turn ${info.turn}` : 'New campaign';
}

$('btn-continue').onclick = () => {
  if (loadGame()) showScreen(null);
  else { refreshLauncher(); showToast('Could not load the saved game.'); }
};

$('btn-open-launcher').onclick = () => {
  $('btn-setup-cancel').style.display = 'none';
  showScreen('setup-screen');
};

// In-game menu -> setup screen, with a way back so the game is never lost by accident
$('btn-menu').onclick = () => {
  $('btn-setup-cancel').style.display = state.gameOver ? 'none' : '';
  showScreen('setup-screen');
};
$('btn-setup-cancel').onclick = () => showScreen(null);

$('btn-start-battle').onclick = () => {
  const inProgress = state.map.length && !state.gameOver;
  if (inProgress && !confirm('Start a new campaign? Your current game will be replaced.')) return;
  initGame();
  showScreen(null);
  saveGame();
};

$('btn-play-again').onclick = () => {
  $('btn-setup-cancel').style.display = 'none';
  showScreen('setup-screen');
};
$('btn-view-map').onclick = () => showScreen(null);

function showGameOver() {
  const won = state.gameOver === 'victory';
  $('gameover-title').textContent = won ? '🏆 Victory!' : '💀 Defeat';
  const cities = state.cities.filter(c => c.owner === 0).length;
  $('gameover-desc').textContent = won
    ? `${state.players[0].faction.name} rules the realm on turn ${state.turn} with ${cities} cities.`
    : `Your last city fell on turn ${state.turn}.`;
  showScreen('gameover-screen');
}

// Feedback button (hidden when no URL is configured)
if (APP_CONFIG.FEEDBACK_URL) {
  const fb = document.createElement('button');
  fb.className = 'hud-btn';
  fb.id = 'btn-feedback';
  fb.textContent = '💬 Feedback';
  fb.onclick = () => { window.location.href = APP_CONFIG.FEEDBACK_URL; };
  $('btn-menu').before(fb);
}

// Developer tools: only exist when DEV_MODE is true (never in a player build)
if (APP_CONFIG.DEV_MODE) {
  const dev = document.createElement('button');
  dev.className = 'hud-btn';
  dev.textContent = '🛠 Dev';
  dev.onclick = () => {
    state.map.forEach(row => row.forEach(t => { t.explored = true; }));
    state.players[0].gold += 10;
    updateHUD();
  };
  $('btn-menu').before(dev);
}

refreshLauncher();
showScreen('launcher-screen');
