// ==========================================
// 2. STATE & UI INITIALIZATION
// ==========================================
let selectedFactionId = 'gondor';
let selectedMapMode = 'sw_mountains';
const setupSettings = {}; // choices made on the setup screen (difficulty, mode)

const state = {
  gridSize: 30,
  map: [],
  units: [],
  cities: [],
  players: [],
  turn: 1,
  mapMode: 'sw_mountains',
  settings: { ...DEFAULT_SETTINGS },
  gameOver: null, // null while playing, otherwise 'victory' | 'defeat'
  selectedTile: null,
  selectedUnit: null,
  validMoves: [],
  validAttacks: [],
  camera: { x: 0, y: 0, zoom: 1 }
};

// The human whose turn it is (and whose view is shown). 0 in single-player games;
// in pass-and-play it changes at each handoff.
function me() { return state.current || 0; }
const isHuman = pid => !!(state.players[pid] && state.players[pid].isHuman);
const hotseat = () => state.players.filter(p => p.isHuman).length > 1;

const canvas = document.getElementById('gameCanvas');
// The renderer points ctx at an offscreen canvas while it builds the terrain cache
// eslint-disable-next-line prefer-const
let ctx = canvas.getContext('2d');

function showToast(msg, iconName) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  if (iconName) el.insertAdjacentHTML('afterbegin', icon(iconName));
  el.style.opacity = '1';
  clearTimeout(el._timer);
  el._timer = setTimeout(() => { el.style.opacity = '0'; }, 2400);
}

// Build Faction Cards
const factionGrid = document.getElementById('faction-grid');
FACTIONS.forEach(f => {
  const card = document.createElement('div');
  card.className = 'faction-card' + (f.id === selectedFactionId ? ' selected' : '');
  card.dataset.realm = f.id;
  card.style.setProperty('--realm', f.color);
  card.style.setProperty('--realm-dark', f.dark);
  card.innerHTML = `
    <span class="realm-crest">${icon(f.crest || UNIT_ICON[f.startUnit])}</span>
    <div>
      <div class="faction-header">${f.name}</div>
      <div class="faction-desc">${f.bonus}</div>
    </div>
  `;
  card.onclick = () => {
    selectedFactionId = f.id;
    document.querySelectorAll('.faction-card').forEach(c => c.classList.remove('selected'));
    card.classList.add('selected');
  };
  factionGrid.appendChild(card);
});

// Segmented choices on the setup screen (difficulty, later mode)
function bindSeg(groupId, key) {
  const group = document.getElementById(groupId);
  if (!group) return;
  group.querySelectorAll('.seg-btn').forEach(btn => {
    btn.onclick = () => {
      const v = btn.dataset[key];
      setupSettings[key] = /^\d+$/.test(v) ? Number(v) : v;
      updateSetupChips();
      group.querySelectorAll('.seg-btn').forEach(b => { b.classList.toggle('selected', b === btn); b.setAttribute('aria-checked', String(b === btn)); });
    };
  });
}
bindSeg('difficulty-seg', 'difficulty');
bindSeg('mode-seg', 'mode');
bindSeg('opponents-seg', 'opponents');
bindSeg('size-seg', 'size');
bindSeg('humans-seg', 'humans');

// Board sizes shown on the map cards and the size buttons follow the choices
function updateSetupChips() {
  const size = setupSettings.size || DEFAULT_SETTINGS.size;
  document.querySelectorAll('[data-chip]').forEach(c => { const n = MAP_SIZES[c.dataset.chip][size]; c.textContent = `${n}×${n}`; });
  ['s', 'm', 'l'].forEach(k => {
    const n = MAP_SIZES[selectedMapMode][k];
    document.getElementById('size-' + k).textContent = `${n}×${n}` + ({ s: ' · quick', l: ' · epic' }[k] || '');
  });
  // Every human needs a realm: pass-and-play players count against the rivals
  const opp = setupSettings.opponents || DEFAULT_SETTINGS.opponents;
  document.querySelectorAll('#humans-seg .seg-btn').forEach(b => { b.disabled = Number(b.dataset.humans) > opp + 1; });
}

// Map Selector
document.querySelectorAll('.map-card').forEach(card => {
  card.onclick = () => {
    selectedMapMode = card.dataset.map;
    document.querySelectorAll('.map-card').forEach(c => c.classList.remove('selected'));
    card.classList.add('selected');
    updateSetupChips();
  };
});

updateSetupChips();
