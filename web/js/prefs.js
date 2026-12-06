// ==========================================
// 1b. PLAYER PREFERENCES (separate from the game save, survive new campaigns)
// ==========================================
const PREFS_KEY = APP_CONFIG.SAVE_KEY.replace(/\.save\.v\d+$/, '') + '.prefs';
const PREF_DEFAULTS = { tutorialDone: false, colorblind: false, textScale: 1, sound: true, volume: 0.6, tips: true, tipsSeen: [], lang: 'de', langChosen: false };
const prefs = (() => {
  try { return { ...PREF_DEFAULTS, ...JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') }; } catch (e) { return { ...PREF_DEFAULTS }; }
})();
function savePrefs() {
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch (e) { /* private mode: keep in memory */ }
}

// Colour-blind-safe realm colours (based on the Okabe–Ito palette)
const CB_COLORS = {
  gondor:  { color: '#f8fafc', dark: '#334155' },
  rohan:   { color: '#f0e442', dark: '#6b6400' },
  elves:   { color: '#56b4e9', dark: '#0b4f75' },
  dwarves: { color: '#e69f00', dark: '#6b4a00' },
  mordor:  { color: '#9b59b6', dark: '#3b1d4a' },
  azure:   { color: '#0072b2', dark: '#00314d' },
  samurai: { color: '#cc79a7', dark: '#5c2a47' },
  indian:  { color: '#009e73', dark: '#00402f' },
  chinese: { color: '#d55e00', dark: '#5a2000' },
  knights: { color: '#b0b0b0', dark: '#333333' }
};
let baseColors = null;
function applyPrefs() {
  if (!baseColors) baseColors = Object.fromEntries(FACTIONS.map(f => [f.id, { color: f.color, dark: f.dark }]));
  FACTIONS.forEach(f => Object.assign(f, prefs.colorblind ? CB_COLORS[f.id] : baseColors[f.id]));
  document.documentElement.style.setProperty('--ts', String(prefs.textScale || 1));
  document.querySelectorAll('.faction-card').forEach((card, i) => {
    card.style.setProperty('--realm', FACTIONS[i].color);
    card.style.setProperty('--realm-dark', FACTIONS[i].dark);
  });
}
