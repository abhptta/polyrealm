// ==========================================
// 1. FACTIONS & GAME CONFIGURATION
// ==========================================
const FACTIONS = [
  {
    id: 'gondor',
    name: 'Gondor',
    color: '#e5e7eb',
    accent: '#3b82f6',
    startUnit: 'warrior',
    bonus: 'Fortified cities (+50% defence) & sturdy infantry (+1 DEF)',
    prefersMountains: false
  },
  {
    id: 'rohan',
    name: 'Rohan',
    color: '#10b981',
    accent: '#f59e0b',
    startUnit: 'rider',
    bonus: 'Starts with fast Cavalry Rider vanguard',
    prefersMountains: false
  },
  {
    id: 'elves',
    name: 'Elves',
    color: '#34d399',
    accent: '#06b6d4',
    startUnit: 'archer',
    bonus: 'Long-range Sylvan Archer; +50% defence in forests',
    prefersMountains: false
  },
  {
    id: 'dwarves',
    name: 'Dwarves',
    color: '#f59e0b',
    accent: '#b45309',
    startUnit: 'warrior',
    bonus: 'Mountain lords (+1 extra gold from Gold Ore peaks)',
    prefersMountains: true
  },
  {
    id: 'mordor',
    name: 'Mordor',
    color: '#ef4444',
    accent: '#7f1d1d',
    startUnit: 'warrior',
    bonus: 'Landlocked spawns; Warriors & Knights cost 1 less',
    prefersMountains: true
  },
  {
    id: 'azure',
    name: 'Azure Imperium',
    color: '#6366f1',
    accent: '#8b5cf6',
    startUnit: 'archer',
    bonus: '+3 starting Gold treasury for rapid expansion',
    prefersMountains: false
  }
];

const UNIT_TYPES = {
  warrior: { name: 'Warrior', cost: 2, hp: 10, maxHp: 10, atk: 2, def: 2, move: 1, range: 1, icon: '⚔️' },
  archer:  { name: 'Archer',  cost: 3, hp: 8,  maxHp: 8,  atk: 2, def: 1, move: 1, range: 2, icon: '🏹' },
  rider:   { name: 'Rider',   cost: 3, hp: 10, maxHp: 10, atk: 2, def: 1, move: 2, range: 1, icon: '🐎' },
  knight:  { name: 'Knight',  cost: 5, hp: 15, maxHp: 15, atk: 4, def: 3, move: 2, range: 1, icon: '🛡️' }
};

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
  // Where the in-game "Send feedback" button goes. A mailto: link or any
  // form URL (e.g. a Google Form). Leave '' to hide the button.
  FEEDBACK_URL: 'mailto:?subject=PolyRealm%20feedback',
  // Developer tools (reveal map, +gold). MUST stay false in any build you
  // give to friends: players get no debug or cheat controls.
  DEV_MODE: false,
  SAVE_KEY: 'polyrealm.save.v1'
};
