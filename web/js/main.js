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
  $('btn-open-launcher').classList.toggle('btn-primary', !info); // the main action is the blue one
  $('launcher-status').textContent = info ? `Saved: ${info.faction}, turn ${info.turn}`
    : (saveProblem ? 'Your saved game was damaged and could not be loaded. Start a new campaign.' : 'New campaign');
}

$('btn-continue').onclick = () => {
  if (loadGame()) showScreen(null);
  else { refreshLauncher(); showToast('Could not load the saved game.'); }
};

$('btn-open-launcher').onclick = () => {
  $('btn-setup-cancel').style.display = 'none';
  showScreen('setup-screen');
};

// In-game menu sheet; New campaign goes to setup with a way back, so the game is never lost by accident
$('btn-menu').onclick = () => {
  $('menu-difficulty').textContent = DIFFICULTY[state.settings.difficulty] ? DIFFICULTY[state.settings.difficulty].label : '';
  $('menu-screen').style.display = 'flex';
};
const closeMenu = () => { $('menu-screen').style.display = 'none'; };
$('btn-menu-resume').onclick = closeMenu;
$('btn-menu-new').onclick = () => {
  closeMenu();
  $('btn-setup-cancel').style.display = state.gameOver ? 'none' : '';
  showScreen('setup-screen');
};
$('btn-menu-codex').onclick = () => { closeMenu(); openCodex(); };
$('btn-launcher-codex').onclick = openCodex;
$('btn-launcher-settings').onclick = openSettings;
$('btn-menu-settings').onclick = () => { closeMenu(); openSettings(); };
$('btn-menu-tutorial').onclick = () => { closeMenu(); startTutorial(); };
$('menu-screen').onclick = e => { if (e.target.id === 'menu-screen') closeMenu(); };
$('btn-setup-cancel').onclick = () => showScreen(null);

$('btn-start-battle').onclick = () => {
  const inProgress = state.map.length && !state.gameOver;
  if (inProgress && !confirm('Start a new campaign? Your current game will be replaced.')) return;
  initGame();
  showScreen(null);
  saveGame();
  if (!prefs.tutorialDone) startTutorial();
};

$('btn-play-again').onclick = () => {
  $('btn-setup-cancel').style.display = 'none';
  showScreen('setup-screen');
};
$('btn-view-map').onclick = () => showScreen(null);

function showGameOver() {
  const won = state.gameOver === 'victory';
  const me = state.players[0];
  const emblem = $('gameover-emblem');
  emblem.innerHTML = icon(won ? 'trophy' : 'skull');
  emblem.className = 'gameover-emblem ' + (won ? 'won' : 'lost');
  $('gameover-title').textContent = won ? 'Victory' : 'Defeat';
  $('gameover-desc').textContent = won
    ? `${me.faction.name} rules the realm.`
    : `Your last city fell. The realm of ${me.faction.name} is no more.`;
  const stat = (name, label, value) => `<div class="go-stat">${icon(name)}<b>${value}</b><small>${label}</small></div>`;
  const score = playerFinalScore();
  const best = recordBestScore(score);
  if (state.settings.mode === 'chronicle') {
    $('gameover-title').textContent = won ? 'Chronicle won' : (me.alive ? 'Chronicle complete' : 'Defeat');
    if (me.alive) $('gameover-desc').textContent = won ? `${me.faction.name} leads the realms after ${CHRONICLE_TURNS} turns.` : `Another realm outscored ${me.faction.name}. Try again!`;
  }
  $('gameover-stats').innerHTML =
    stat('turn', 'Turns', state.turn) +
    stat('castle', 'Cities', state.cities.filter(c => c.owner === 0).length) +
    stat('star', `Score · best ${best}`, score);
  showScreen('gameover-screen');
}

// Feedback button (hidden when no URL is configured)
if (APP_CONFIG.FEEDBACK_URL) {
  $('btn-feedback').onclick = () => { window.location.href = APP_CONFIG.FEEDBACK_URL; };
} else {
  $('btn-feedback').style.display = 'none';
}

// Developer tools: only exist when DEV_MODE is true (never in a player build)
if (APP_CONFIG.DEV_MODE) {
  const dev = document.createElement('button');
  dev.className = 'icon-btn';
  dev.textContent = 'DEV';
  dev.onclick = () => {
    state.map.forEach(row => row.forEach(t => { t.explored = true; }));
    state.players[0].gold += 10;
    updateHUD();
  };
  $('btn-center').before(dev);
}

$('app-version').textContent = `Version ${APP_CONFIG.VERSION}`;

// Offline support for the home-screen web app. Only on http(s): file:// copies
// and the native iOS app already have every file locally.
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform())) {
  navigator.serviceWorker.register('sw.js').catch(err => console.warn('Offline mode unavailable:', err.message));
}

applyPrefs();
refreshLauncher();
showScreen('launcher-screen');
