'use strict';
/* exported dailyKey, dailySetup, startDaily, recordDaily, dailyBest, dailyLabel */
// ==========================================
// 9e. DAILY REALM (one seeded world per calendar day, offline)
// ==========================================
// The date picks the world, your realm and the map seed, so everyone who plays
// today on any device starts from the same board. Fixed rules: 3 rivals, Normal,
// Chronicle (best score after 30 turns). The best score per day stays on this device.
const DAILY_MAPS = ['continental', 'archipelago', 'sw_mountains', 'crown', 'rivers', 'inland', 'frontier', 'greatwall'];
const DAILY_RULES = { opponents: 3, size: 'm', difficulty: 'normal', mode: 'chronicle', humans: 1 };
const DAILY_STORE = () => APP_CONFIG.SAVE_KEY + '.daily';

// Local calendar date, so the daily world changes at the player's midnight
function dailyKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function hashString(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function seededRandom(seed) { // mulberry32
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function dailySetup(key = dailyKey()) {
  const h = hashString('polyrealm-daily-' + key);
  const map = DAILY_MAPS[h % DAILY_MAPS.length];
  const faction = FACTIONS[Math.floor(h / DAILY_MAPS.length) % FACTIONS.length].id;
  return { key, map, faction, seed: h };
}
function dailyMapName(map) {
  if (PREMADE_MAPS[map]) return PREMADE_MAPS[map].name;
  return { continental: 'Continental Pangaea', archipelago: 'Shattered Isles', sw_mountains: 'Southwest Mountains' }[map] || map;
}
function dailyLabel(key = dailyKey()) {
  const d = dailySetup(key), f = FACTIONS.find(x => x.id === d.faction);
  return `${dailyMapName(d.map)} · ${f ? f.name : d.faction}`;
}

function dailyScores() {
  try { const v = JSON.parse(localStorage.getItem(DAILY_STORE()) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (e) { return {}; }
}
const dailyBest = (key = dailyKey()) => dailyScores()[key] || 0;
// Keeps the best score per day (the last 60 days)
function recordDaily(key, score) {
  const all = dailyScores();
  const best = Math.max(all[key] || 0, score);
  all[key] = best;
  const keep = Object.keys(all).sort().slice(-60);
  const out = {}; keep.forEach(k => { out[k] = all[k]; });
  try { localStorage.setItem(DAILY_STORE(), JSON.stringify(out)); } catch (e) { /* storage full: the run still counts on screen */ }
  return best;
}

// Builds today's world with a date-seeded random source, then restores the
// player's own setup choices and the normal random source
function startDaily(key = dailyKey()) {
  const d = dailySetup(key);
  const keep = { faction: selectedFactionId, map: selectedMapMode, settings: { ...setupSettings } };
  const random = Math.random;
  selectedFactionId = d.faction; selectedMapMode = d.map;
  Object.assign(setupSettings, DAILY_RULES);
  Math.random = seededRandom(d.seed);
  try { initGame(); } finally {
    Math.random = random;
    selectedFactionId = keep.faction; selectedMapMode = keep.map;
    Object.keys(setupSettings).forEach(k => { delete setupSettings[k]; });
    Object.assign(setupSettings, keep.settings);
  }
  state.settings.daily = key;
  state.tieSalt = Math.random() * 1000; // the AI's own choices still vary run to run
  return d;
}
