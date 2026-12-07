// ==========================================
// 0. ERROR BOUNDARY (first script, so it also catches errors while loading)
// ==========================================
// Any uncaught error shows a friendly screen instead of a frozen game. The last
// good save is kept (it is written after every action), so Continue still works.
function showErrorScreen(err) {
  const el = document.getElementById('error-screen');
  if (!el || el.style.display === 'flex') return;
  document.getElementById('error-detail').textContent = String((err && err.message) || err || 'Unknown error').slice(0, 200);
  el.style.display = 'flex';
}
window.addEventListener('error', e => showErrorScreen(e.error || e.message));
window.addEventListener('unhandledrejection', e => showErrorScreen(e.reason));
const btnErrorReload = document.getElementById('btn-error-reload');
if (btnErrorReload) btnErrorReload.onclick = () => location.reload();

// ==========================================
// 1. FACTIONS & GAME CONFIGURATION
// ==========================================
const FACTIONS = [
  {
    id: 'gondor',
    name: 'Gondor',
    color: '#e2e8f0',
    dark: '#475569',
    accent: '#2563eb',
    startUnit: 'warrior',
    bonus: 'Fortified cities (+50% defence) & sturdy infantry (+1 DEF)',
    prefersMountains: false
  },
  {
    id: 'rohan',
    name: 'Rohan',
    color: '#facc15',
    dark: '#713f12',
    accent: '#16a34a',
    startUnit: 'rider',
    bonus: 'Starts with fast Cavalry Rider vanguard',
    prefersMountains: false
  },
  {
    id: 'elves',
    name: 'Elves',
    color: '#22d3ee',
    dark: '#155e75',
    accent: '#a7f3d0',
    startUnit: 'archer',
    bonus: 'Long-range Sylvan Archer; +50% defence in forests; Archers cost 1 gold less; +2 starting gold',
    prefersMountains: false
  },
  {
    id: 'dwarves',
    name: 'Dwarves',
    color: '#fb923c',
    dark: '#7c2d12',
    accent: '#fde68a',
    startUnit: 'warrior',
    bonus: 'Mountain lords (+1 extra gold from Gold Ore peaks); Spartans cost 1 gold less',
    prefersMountains: true
  },
  {
    id: 'mordor',
    name: 'Mordor',
    color: '#ef4444',
    dark: '#450a0a',
    accent: '#1c1917',
    startUnit: 'warrior',
    bonus: 'Landlocked spawns; Warriors & Knights cost 1 less',
    prefersMountains: true
  },
  {
    id: 'azure',
    name: 'Azure Imperium',
    color: '#a78bfa',
    dark: '#3b0764',
    accent: '#e9d5ff',
    startUnit: 'archer',
    bonus: '+3 starting Gold treasury for rapid expansion',
    prefersMountains: false
  },
  {
    id: 'samurai',
    name: 'Samurai',
    color: '#f472b6',
    dark: '#831843',
    accent: '#fdf2f8',
    crest: 'blossom',
    city: 'tiered',
    startUnit: 'spearman',
    bonus: 'Blade discipline: +1 damage when attacking at full health; Spearmen cost 1 gold less',
    prefersMountains: false
  },
  {
    id: 'indian',
    name: 'Indian Empire',
    color: '#34d399',
    dark: '#065f46',
    accent: '#fde047',
    crest: 'lotus',
    city: 'dome',
    startUnit: 'warrior',
    bonus: 'Fertile lands: harvests cost 1 gold less; +1 starting gold',
    prefersMountains: false
  },
  {
    id: 'chinese',
    name: 'Chinese Empire',
    color: '#3b82f6',
    dark: '#1e3a8a',
    accent: '#fbbf24',
    crest: 'jade',
    city: 'pagoda',
    startUnit: 'archer',
    bonus: 'Imperial treasury: the capital pays +1 extra gold every turn',
    prefersMountains: false
  },
  {
    id: 'knights',
    name: 'Knights of Elysium',
    color: '#a3e635',
    dark: '#3f6212',
    accent: '#fef9c3',
    crest: 'wings',
    city: 'spire',
    startUnit: 'rider',
    bonus: 'Elysian vigour: resting units heal 3 HP (others heal 2)',
    prefersMountains: false
  }
];

// AI personality per realm: which units it leans on (training weight multipliers),
// which techs it reaches for first, and a line for the codex
const REALM_AI = {
  gondor:  { text: 'Steadfast: holds its cities with warriors and spearmen, walls early.', units: { warrior: 1.3, spearman: 1.3 }, research: ['farming', 'masonry'] },
  rohan:   { text: 'Horse lords: riders and knights, fast village raids.', units: { rider: 1.6, knight: 1.4 }, research: ['riding', 'chivalry'] },
  elves:   { text: 'Woodland archers: shoots from the forests behind a hedge of spears.', units: { archer: 1.6, spearman: 1.3 }, research: ['archery', 'drill', 'forestry'] },
  dwarves: { text: 'Mountain clans: axemen and Spartans, digs for gold.', units: { axeman: 1.5, spartan: 1.3 }, research: ['mining', 'bronzework', 'drill', 'smithing'] },
  mordor:  { text: 'Endless hosts: cheap warriors and berserkers, attacks early.', units: { warrior: 1.5, berserker: 1.5 }, research: ['drill', 'smithing', 'fury'] },
  azure:   { text: 'Scholars: researches fast and saves for a Dragon.', units: { archer: 1.2, catapult: 1.3 }, research: ['riding', 'chivalry', 'farming', 'masonry', 'siegecraft', 'drill', 'smithing', 'dragonlore'] },
  samurai: { text: 'Duellists: swordsmen and archers in disciplined lines, strikes first.', units: { swordsman: 2, archer: 1.3, berserker: 1.2 }, research: ['drill', 'smithing', 'archery'] },
  indian:  { text: 'Builders: grows its cities first and guards them with spearmen and swordsmen.', units: { spearman: 1.5, swordsman: 1.4, archer: 1.2, warrior: 1.2 }, research: ['farming', 'drill', 'smithing', 'masonry'] },
  chinese: { text: 'Patient empire: archers on the walls, then siege engines.', units: { archer: 1.5, catapult: 1.6, spearman: 1.2 }, research: ['archery', 'farming', 'masonry', 'siegecraft'] },
  knights: { text: 'Holy order of cavalry: knights early and often, swordsmen behind.', units: { knight: 1.8, rider: 1.3, swordsman: 1.2 }, research: ['riding', 'chivalry', 'smithing'] }
};
FACTIONS.forEach(f => { f.ai = REALM_AI[f.id]; });

const UNIT_TYPES = {
  warrior: { name: 'Warrior', cost: 2, hp: 10, maxHp: 10, atk: 2, def: 2, move: 1, range: 1 },
  archer:  { name: 'Archer',  cost: 3, hp: 8,  maxHp: 8,  atk: 2, def: 1, move: 1, range: 2 },
  rider:   { name: 'Rider',   cost: 3, hp: 10, maxHp: 10, atk: 2, def: 1, move: 2, range: 1, skills: ['mounted'] },
  knight:  { name: 'Knight',  cost: 6, hp: 15, maxHp: 15, atk: 4, def: 3, move: 2, range: 1, skills: ['mounted'] },
  // Pike line: +50% damage against mounted units and flyers, when it attacks and when it strikes back
  spearman:  { name: 'Spearman',  cost: 3, hp: 10, maxHp: 10, atk: 2, def: 2, move: 1, range: 1, skills: ['brace'] },
  // Solid all-rounder with a shield
  swordsman: { name: 'Swordsman', cost: 5, hp: 14, maxHp: 14, atk: 3, def: 3, move: 1, range: 1, skills: ['shield'] },
  // Shield-breaker: +50% damage against shield units (Spartans, Swordsmen) and ignores the shield wall
  axeman:    { name: 'Axeman',    cost: 4, hp: 12, maxHp: 12, atk: 3, def: 1, move: 1, range: 1, skills: ['cleave'] },
  // All attack, little armour; its blows do not weaken as it is wounded
  berserker: { name: 'Berserker', cost: 6, hp: 12, maxHp: 12, atk: 5, def: 1, move: 1, range: 1, skills: ['rage'] },
  // Elite shield-wall infantry: +1 DEF per adjacent friendly unit (max +2); its attack bashes the target back a tile
  spartan: { name: 'Spartan', cost: 9, hp: 16, maxHp: 16, atk: 4, def: 4, move: 1, range: 1, skills: ['shieldwall', 'bash', 'shield'] },
  // Late-game flyer and the strongest unit: crosses water and mountains, fire breath at range 2 also
  // scorches enemies next to the target. Needs Dragonlore (tier 5) and a level 4 city
  dragon:  { name: 'Dragon',  cost: 22, hp: 28, maxHp: 28, atk: 6, def: 3, move: 3, range: 2, skills: ['fly', 'splash'], minLevel: 4 },
  // Siege engine: hurls stones 3 tiles; +50% damage against units standing in a city, fragile up close
  catapult:{ name: 'Catapult', cost: 7, hp: 10, maxHp: 10, atk: 3, def: 1, move: 1, range: 3, skills: ['siege'] },
  // Warship: launched at a harbour, never leaves the water; range 2 reaches the coast
  warship: { name: 'Warship', cost: 8, hp: 12, maxHp: 12, atk: 3, def: 2, move: 2, range: 2, skills: ['naval'] }
};
// Units a realm can field: each city supports (its level + 1). Free units from ruins
// and rewards may go over the cap; training stops until the army shrinks.
const unitCap = pid => state.cities.filter(c => c.owner === pid).reduce((s, c) => s + c.level + 1, 0);
const DRAGON_CAP = 1; // dragons per realm alive at once

// AI strength. income: change to AI gold per turn; budget: units per city the AI keeps;
// calmTurns: Easy rivals only fight near their own cities until this turn; huntHuman: prefer the player's targets.
const DIFFICULTY = {
  // Tactics per level: defend = guard threatened cities; focus = pick kills and avoid suicidal
  // attacks; retreat = pull badly hurt units back to heal; plan = choose research by need;
  // gather = wait near an enemy city until friends arrive; escort = catapults stay next to a guard.
  easy:   { label: 'Easy',   income: -1, budget: 1, scouts: 1, calmTurns: 25, huntHuman: false, knightChance: 0.15, defend: false, focus: false, retreat: false, plan: false, gather: false, escort: false,
    research: ['farming', 'mining', 'archery', 'drill', 'forestry', 'riding', 'masonry'] },
  normal: { label: 'Normal', income: 0,  budget: 2, scouts: 1, calmTurns: 0,  huntHuman: false, knightChance: 0.4, defend: true, focus: true, retreat: false, plan: false, gather: true, escort: true, focusSort: false, retreatAt: 0.25,
    research: ['mining', 'farming', 'riding', 'drill', 'archery', 'chivalry', 'smithing', 'forestry', 'bronzework', 'masonry', 'phalanx', 'fury', 'siegecraft', 'seafaring', 'dragonlore'] },
  hard:   { label: 'Hard',   income: 2,  budget: 3, scouts: 2, calmTurns: 0,  huntHuman: true,  knightChance: 0.55, defend: true, focus: true, retreat: true, plan: true, gather: true, escort: true, focusSort: false, retreatAt: 0.25,
    research: ['riding', 'mining', 'chivalry', 'drill', 'smithing', 'bronzework', 'phalanx', 'fury', 'dragonlore', 'farming', 'masonry', 'siegecraft', 'archery', 'forestry', 'seafaring'] },
  // For pros: Hard's tactics with a bigger economy (income, a start bonus), research at
  // 70% cost and up to two techs a turn, larger armies and earlier growth spending
  extreme: { label: 'Extreme', income: 4, budget: 4, scouts: 2, calmTurns: 0, huntHuman: true, knightChance: 0.6, defend: true, focus: true, retreat: true, plan: true, gather: true, escort: true, focusSort: false, retreatAt: 0.25,
    startGold: 4, techDiscount: 0.3, researchPerTurn: 2, growGold: 5,
    research: ['riding', 'mining', 'chivalry', 'drill', 'smithing', 'bronzework', 'phalanx', 'fury', 'dragonlore', 'farming', 'masonry', 'siegecraft', 'archery', 'forestry', 'seafaring'] }
};

// Per-game settings stored in the save. New games start on Easy so beginners can win.
const DEFAULT_SETTINGS = { difficulty: 'easy', mode: 'dominion', opponents: 3, size: 'm', humans: 1 };

// Board size per map and size choice. Medium is the concept's size for each map
// (Southwest Mountains 30×30); Small and Large are setup options.
const MAP_SIZES = { sw_mountains: { s: 22, m: 30, l: 36 }, continental: { s: 18, m: 24, l: 32 }, archipelago: { s: 20, m: 24, l: 30 } };

const TERRAIN = {
  WATER: 'water',
  PLAINS: 'plains',
  FOREST: 'forest',
  MOUNTAIN: 'mountain',
  ASHLAND: 'ashland'
};

// ==========================================
// BUILD SETTINGS (edit these, nothing else needed)
// ==========================================
const APP_CONFIG = {
  // TODO: set this to the email address that should receive player feedback
  // (your own address). Leave '' until then: the in-game form still opens, but
  // Send stays disabled and the player can copy the text. Do not invent an address.
  FEEDBACK_TO: '',
  // Kept for older builds. The feedback form composes a mailto to FEEDBACK_TO.
  FEEDBACK_URL: '',
  // TODO: set these to your Supabase project URL and the anon (public) key after
  // you run supabase/schema.sql. Never put the service-role key here. Leave both
  // '' to hide sign-in and the leaderboard; guest play and offline play still work.
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: '',
  // Optional GoatCounter site code (e.g. 'polyrealm'), not a URL. Leave ''
  // until you have a site; only then is their count script loaded. No cookies
  // and no personal data. A missing script or a failed request is ignored, so
  // offline play is unaffected.
  GOATCOUNTER_CODE: '',
  // Developer tools (reveal map, +gold). MUST stay false in any build you
  // give to friends: players get no debug or cheat controls.
  VERSION: '1.0.0-rc1', // keep in step with package.json and CHANGELOG.md
  DEV_MODE: false,
  SAVE_KEY: 'polyrealm.save.v1'
};

// Fair shuffle (Fisher–Yates). sort(() => random - 0.5) is biased toward the
// original order, which kept the realms at the end of FACTIONS out of most games.
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Loads GoatCounter only when APP_CONFIG.GOATCOUNTER_CODE is set. Failures are
// silent so a blocked or offline request never breaks the game.
function loadGoatCounter(doc, code) {
  try {
    const c = typeof code === 'string' ? code.trim() : '';
    if (!c || !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(c)) return;
    if (!doc || !doc.createElement) return;
    const s = doc.createElement('script');
    s.async = true;
    s.src = 'https://gc.zgo.at/count.js';
    s.setAttribute('data-goatcounter', 'https://' + c + '.goatcounter.com/count');
    s.onerror = function () {};
    (doc.head || doc.documentElement || doc.body).appendChild(s);
  } catch (err) { /* visit counts must never break the game */ }
}
if (typeof document !== 'undefined') loadGoatCounter(document, APP_CONFIG.GOATCOUNTER_CODE);
