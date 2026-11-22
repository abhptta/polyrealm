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
  const best = dailyBest();
  $('daily-sub').textContent = `${dailyLabel()} · ${best ? `best ${best}` : 'not played today'}`;
}

$('btn-daily').onclick = () => {
  const inProgress = state.map.length && !state.gameOver;
  if (inProgress && !confirm("Start today's Daily Realm? Your current game will be replaced.")) return;
  startDaily();
  showScreen(null);
  saveGame();
  showToast(`Daily Realm, ${dailyKey()}: ${dailyLabel()}. Same world for everyone today. Best score after ${CHRONICLE_TURNS} turns.`, 'map');
};

$('btn-continue').onclick = () => {
  if (loadGame()) { showScreen(null); if (state.handoff) showHandoff(); }
  else { refreshLauncher(); showToast('Could not load the saved game.'); }
};

$('btn-open-launcher').onclick = () => {
  $('btn-setup-cancel').style.display = 'none';
  showScreen('setup-screen');
};

// In-game menu sheet; New campaign goes to setup with a way back, so the game is never lost by accident
$('btn-menu').onclick = () => {
  $('menu-difficulty').textContent = DIFFICULTY[state.settings.difficulty] ? DIFFICULTY[state.settings.difficulty].label : '';
  $('menu-goal').textContent = state.map.length ? goalText() : '';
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
$('btn-menu-ach').onclick = () => { closeMenu(); openAchievements(); };
$('btn-launcher-ach').onclick = openAchievements;
$('btn-realm-list').addEventListener('click', closeMenu);
$('btn-launcher-codex').onclick = openCodex;
$('btn-launcher-settings').onclick = openSettings;
$('btn-menu-settings').onclick = () => { closeMenu(); openSettings(); };
$('btn-menu-tutorial').onclick = () => { closeMenu(); hideTip(); Object.assign(prefs, { tips: true, tipsSeen: [] }); savePrefs(); startTutorial(); };
$('menu-screen').onclick = e => { if (e.target.id === 'menu-screen') closeMenu(); };
$('btn-setup-cancel').onclick = () => showScreen(null);

$('btn-start-battle').onclick = () => {
  const inProgress = state.map.length && !state.gameOver;
  if (inProgress && !confirm('Start a new campaign? Your current game will be replaced.')) return;
  initGame();
  showScreen(null);
  saveGame();
  if (!prefs.tutorialDone && !hotseat()) startTutorial();
  if (hotseat()) showToast(`${state.players[0].faction.name} goes first. Pass the device after each turn.`, 'flag');
};

$('btn-play-again').onclick = () => {
  $('btn-setup-cancel').style.display = 'none';
  showScreen('setup-screen');
};
$('btn-view-map').onclick = () => showScreen(null);

function showGameOver() {
  const won = state.gameOver === 'victory';
  sfx(won ? 'victory' : 'defeat');
  // Pass-and-play: the screen celebrates the winning player
  const hero = hotseat() && state.winner != null ? state.players[state.winner] : state.players[0];
  const emblem = $('gameover-emblem');
  emblem.innerHTML = icon(won ? 'trophy' : 'skull');
  emblem.className = 'gameover-emblem ' + (won ? 'won' : 'lost');
  $('gameover-title').textContent = won ? (hotseat() ? `${hero.faction.name} wins` : 'Victory') : 'Defeat';
  $('gameover-desc').textContent = won
    ? `${hero.faction.name} rules the realm.`
    : `Your last city fell. The realm of ${hero.faction.name} is no more.`;
  const stat = (name, label, value) => `<div class="go-stat">${icon(name)}<b>${value}</b><small>${label}</small></div>`;
  const score = hotseat() ? realmScore(hero.id) : playerFinalScore();
  const best = hotseat() ? score : recordBestScore(score); // best score is for solo games
  const daily = state.settings.daily && !hotseat() ? recordDaily(state.settings.daily, score) : 0;
  if (state.settings.mode === 'chronicle') {
    $('gameover-title').textContent = won ? 'Chronicle won' : (hero.alive ? 'Chronicle complete' : 'Defeat');
    if (hero.alive) $('gameover-desc').textContent = won ? `${hero.faction.name} leads the realms after ${CHRONICLE_TURNS} turns.` : `Another realm outscored ${hero.faction.name}. Try again!`;
  }
  $('gameover-stats').innerHTML =
    stat('turn', 'Turns', state.turn) +
    stat('castle', 'Cities', state.cities.filter(c => c.owner === hero.id).length) +
    stat('star', daily ? `Daily ${state.settings.daily} · best ${daily}` : `Score · best ${best}`, score);
  if (daily) $('gameover-desc').textContent += ` Daily Realm: ${dailyLabel(state.settings.daily)}. Come back tomorrow for a new world.`;
  renderEndStats(hero.id);
  checkAchievements(true);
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
    state.players[me()].gold += 10;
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
