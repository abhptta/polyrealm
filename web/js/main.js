/*! Copyright (c) 2026 PolyRealm. All rights reserved. */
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
  $('launcher-status').textContent = info ? t('launcher.saved', { faction: info.faction, turn: info.turn })
    : (saveProblem ? t('launcher.damaged') : t('launcher.new'));
  const best = dailyBest();
  $('daily-sub').textContent = `${dailyLabel()} · ${best ? t('launcher.dailyBest', { score: best }) : t('launcher.dailyNew')}`;
  const about = $('launcher-about');
  if (about) {
    const who = (typeof onlineUser === 'function' && onlineUser()) ? t('launcher.signedIn', { name: onlineUser().display_name }) : '';
    about.textContent = t('launcher.about', { version: APP_CONFIG.VERSION }) + (who ? ' · ' + who : '');
  }
}

$('btn-daily').onclick = () => {
  const inProgress = state.map.length && !state.gameOver;
  if (inProgress && !confirm(t('setup.confirmDaily'))) return;
  startDaily();
  showScreen(null);
  saveGame();
  showToast(t('toast.daily', { date: dailyKey(), label: dailyLabel(), n: CHRONICLE_TURNS }), 'map');
};

$('btn-continue').onclick = () => {
  if (loadGame()) { showScreen(null); if (state.handoff) showHandoff(); }
  else { refreshLauncher(); showToast(t('launcher.loadFail')); }
};

$('btn-open-launcher').onclick = () => {
  $('btn-setup-cancel').style.display = 'none';
  showScreen('setup-screen');
};

// In-game menu sheet; New campaign goes to setup with a way back, so the game is never lost by accident
$('btn-menu').onclick = () => {
  $('menu-difficulty').textContent = DIFFICULTY[state.settings.difficulty] ? t('diff.' + state.settings.difficulty) : '';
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
  if (inProgress && !confirm(t('setup.confirmNew'))) return;
  initGame();
  showScreen(null);
  saveGame();
  if (!prefs.tutorialDone && !hotseat()) startTutorial();
  if (hotseat()) showToast(t('toast.hotseatFirst', { name: state.players[0].faction.name }), 'flag');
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
  $('gameover-title').textContent = won ? (hotseat() ? t('go.wins', { name: hero.faction.name }) : t('go.victory')) : t('go.defeat');
  $('gameover-desc').textContent = won
    ? t('go.rules', { name: hero.faction.name })
    : t('go.lastCity', { name: hero.faction.name });
  const stat = (name, label, value) => `<div class="go-stat">${icon(name)}<b>${value}</b><small>${label}</small></div>`;
  const score = hotseat() ? realmScore(hero.id) : playerFinalScore();
  const best = hotseat() ? score : recordBestScore(score); // best score is for solo games
  const daily = state.settings.daily && !hotseat() ? recordDaily(state.settings.daily, score) : 0;
  if (state.settings.mode === 'chronicle') {
    $('gameover-title').textContent = won ? t('go.chronicleWon') : (hero.alive ? t('go.chronicleDone') : t('go.defeat'));
    if (hero.alive) $('gameover-desc').textContent = won ? t('go.chronicleLead', { name: hero.faction.name, n: CHRONICLE_TURNS }) : t('go.chronicleBehind', { name: hero.faction.name });
  } else if (state.settings.mode === 'dominion') {
    const byCrown = state.crown && state.crown.winner != null;
    const holder = byCrown ? state.players[state.crown.winner] : (state.winner != null ? state.players[state.winner] : hero);
    $('gameover-title').textContent = won ? (byCrown ? t('go.dominionWon') : t('go.victory')) : t('go.defeat');
    if (byCrown) {
      $('gameover-desc').textContent = won
        ? t('go.dominionHold', { name: hero.faction.name })
        : t('go.dominionYield', { holder: holder.faction.name, name: hero.faction.name });
    } else if (!won && hero.alive) {
      $('gameover-desc').textContent = t('go.rules', { name: holder.faction.name });
    }
  }
  $('gameover-stats').innerHTML =
    stat('turn', t('go.turns'), state.turn) +
    stat('castle', t('go.cities'), state.cities.filter(c => c.owner === hero.id).length) +
    stat('star', daily ? t('go.scoreDaily', { date: state.settings.daily, best: daily }) : t('go.scoreBest', { best }), score);
  if (daily) $('gameover-desc').textContent += t('go.dailyNote', { label: dailyLabel(state.settings.daily) });
  renderEndStats(hero.id);
  checkAchievements(true);
  if (!hotseat() && typeof submitOnlineScore === 'function' && (state.settings.mode === 'chronicle' || state.settings.daily)) {
    submitOnlineScore({
      mode: state.settings.daily ? 'daily' : 'chronicle',
      map: state.mapMode,
      difficulty: state.settings.difficulty,
      score,
      turns: state.turn,
      daily_date: state.settings.daily || null
    });
  }
  showScreen('gameover-screen');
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

$('app-version').textContent = t('settings.version', { version: APP_CONFIG.VERSION });

// Offline support for the home-screen web app. Only on http(s): file:// copies
// and the native iOS app already have every file locally.
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform())) {
  navigator.serviceWorker.register('sw.js').catch(err => console.warn('Offline mode unavailable:', err.message));
}

applyPrefs();
applyI18n();
refreshLauncher();
showScreen('launcher-screen');
// First launch: pick a language (German is preselected). Tests set prefs.langChosen.
if (!prefs.langChosen) $('lang-screen').style.display = 'flex';
document.querySelectorAll('#lang-seg .seg-btn, #settings-lang-seg .seg-btn').forEach(btn => {
  btn.onclick = () => {
    setLang(btn.dataset.lang);
    document.querySelectorAll('#lang-seg .seg-btn, #settings-lang-seg .seg-btn').forEach(b => {
      const on = b.dataset.lang === currentLang();
      b.classList.toggle('selected', on);
      b.setAttribute('aria-checked', String(on));
    });
  };
});
$('btn-lang-continue').onclick = () => {
  prefs.langChosen = true; savePrefs();
  $('lang-screen').style.display = 'none';
};
document.querySelectorAll('#lang-seg .seg-btn, #settings-lang-seg .seg-btn').forEach(b => {
  const on = b.dataset.lang === currentLang();
  b.classList.toggle('selected', on);
  b.setAttribute('aria-checked', String(on));
});
if (typeof onlineInit === 'function') onlineInit();
