'use strict';
/* exported ACHIEVEMENTS, unlockAchievement, checkAchievements, achievementsUnlocked, openAchievements */
// ==========================================
// 9d. ACHIEVEMENTS (local only, kept on this device)
// ==========================================
// Solo games only (not pass-and-play, not AI simulations). Each one unlocks once,
// with a toast; the list is in the launcher and the in-game menu.
const ACHIEVEMENTS = [
  { id: 'settler', icon: 'castle', name: 'Settler', desc: 'Hold two cities at once.' },
  { id: 'reviver', icon: 'castle', name: 'From the Ashes', desc: 'Revive a ruined city.' },
  { id: 'veteran', icon: 'star', name: 'Seasoned', desc: 'Have a Veteran unit.' },
  { id: 'mud', icon: 'flag', name: 'Baptism of Mud', desc: 'Promote three of your units in one battlefield fight.' },
  { id: 'spartan', icon: 'spartan', name: 'Shield Wall', desc: 'Field a Spartan.' },
  { id: 'dragon', icon: 'dragon', name: 'Dragon Rider', desc: 'Field a Dragon.' },
  { id: 'metropolis', icon: 'crown', name: 'Metropolis', desc: 'Grow a city to level 5.' },
  { id: 'scholar', icon: 'research', name: 'Scholar', desc: 'Research every tech in one game.' },
  { id: 'conqueror', icon: 'trophy', name: 'Conqueror', desc: 'Win a Conquest game.' },
  { id: 'chronicler', icon: 'turn', name: 'Chronicler', desc: 'Win a Chronicle game.' },
  { id: 'sovereign', icon: 'crown', name: 'Sovereign', desc: 'Win a Dominion game.' },
  { id: 'swift', icon: 'next', name: 'Swift Victory', desc: 'Win a Conquest game before turn 30.' },
  { id: 'hard', icon: 'shield', name: 'Iron Will', desc: 'Win on Hard.' },
  { id: 'extreme', icon: 'fire', name: 'Legend', desc: 'Win on Extreme.' },
  { id: 'all', icon: 'skull', name: 'All Against One', desc: 'Win against nine rivals.' },
  { id: 'wall', icon: 'mountain', name: 'Over the Wall', desc: 'Win on the Great Wall.' },
  { id: 'daily', icon: 'map', name: 'Daily Ruler', desc: 'Finish a Daily Realm.' }
];
const ACH_KEY = () => APP_CONFIG.SAVE_KEY + '.achievements';

function achievementsUnlocked() {
  try { const v = JSON.parse(localStorage.getItem(ACH_KEY()) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (e) { return {}; }
}

const achievementsActive = () => state.map.length && !state.simulation && !hotseat();

function unlockAchievement(id) {
  const a = ACHIEVEMENTS.find(x => x.id === id);
  if (!a || !achievementsActive()) return false;
  const got = achievementsUnlocked();
  if (got[id]) return false;
  got[id] = new Date().toISOString().slice(0, 10);
  try { localStorage.setItem(ACH_KEY(), JSON.stringify(got)); } catch (e) { return false; }
  showToast(t('ach.toast', { name: t('ach.' + a.id + '.name'), desc: t('ach.' + a.id + '.desc') }), 'trophy');
  sfx('levelup');
  return true;
}

// Looks at the board for the player's realm; at the end of a game, the result too
function checkAchievements(end) {
  if (!achievementsActive()) return [];
  const pid = 0, p = state.players[pid], mine = state.cities.filter(c => c.owner === pid), units = state.units.filter(u => u.owner === pid);
  const s = (state.stats && state.stats.players[pid]) || {};
  const ids = [];
  if (mine.length >= 2) ids.push('settler');
  if (s.revived) ids.push('reviver');
  if (units.some(u => u.veteran)) ids.push('veteran');
  if (units.some(u => u.type === 'spartan')) ids.push('spartan');
  if (units.some(u => u.type === 'dragon')) ids.push('dragon');
  if (mine.some(c => c.level >= 5)) ids.push('metropolis');
  if (Object.keys(TECHS).every(t => p.techs.includes(t))) ids.push('scholar');
  if (end && state.gameOver === 'victory') {
    const mode = state.settings.mode;
    if (mode === 'chronicle') ids.push('chronicler');
    else if (mode === 'dominion') ids.push('sovereign');
    else ids.push('conqueror');
    if (mode === 'domination' && state.turn < 30) ids.push('swift');
    if (state.settings.difficulty === 'hard' || state.settings.difficulty === 'extreme') ids.push('hard');
    if (state.settings.difficulty === 'extreme') ids.push('extreme');
    if (state.players.length >= 10) ids.push('all');
    if (state.mapMode === 'greatwall') ids.push('wall');
  }
  if (end && state.settings.daily) ids.push('daily');
  return ids.filter(unlockAchievement);
}

function openAchievements() {
  const got = achievementsUnlocked();
  const n = ACHIEVEMENTS.filter(a => got[a.id]).length;
  document.getElementById('ach-count').textContent = t('ach.count', { n, total: ACHIEVEMENTS.length });
  document.getElementById('ach-body').innerHTML = ACHIEVEMENTS.map(a => `<div class="ach-row ${got[a.id] ? 'got' : 'locked'}">
    <div class="ach-icon">${icon(got[a.id] ? a.icon : 'lock')}</div>
    <div><div class="ach-name">${t('ach.' + a.id + '.name')}</div><div class="ach-desc">${t('ach.' + a.id + '.desc')}${got[a.id] ? ` <span class="ach-date">${got[a.id]}</span>` : ''}</div></div></div>`).join('');
  document.getElementById('ach-screen').style.display = 'flex';
}
document.getElementById('btn-ach-close').onclick = () => { document.getElementById('ach-screen').style.display = 'none'; };
