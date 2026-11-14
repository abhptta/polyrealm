// ==========================================
// 1b. PLAYER PREFERENCES (separate from the game save, survive new campaigns)
// ==========================================
const PREFS_KEY = APP_CONFIG.SAVE_KEY.replace(/\.save\.v\d+$/, '') + '.prefs';
const PREF_DEFAULTS = { tutorialDone: false, colorblind: false, textScale: 1 };
const prefs = (() => {
  try { return { ...PREF_DEFAULTS, ...JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') }; } catch (e) { return { ...PREF_DEFAULTS }; }
})();
function savePrefs() {
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch (e) { /* private mode: keep in memory */ }
}
