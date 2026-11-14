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
  card.style.setProperty('--realm', f.color);
  card.style.setProperty('--realm-dark', f.dark);
  card.innerHTML = `
    <span class="realm-crest">${icon(UNIT_ICON[f.startUnit])}</span>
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
      setupSettings[key] = btn.dataset[key];
      group.querySelectorAll('.seg-btn').forEach(b => { b.classList.toggle('selected', b === btn); b.setAttribute('aria-checked', String(b === btn)); });
    };
  });
}
bindSeg('difficulty-seg', 'difficulty');
bindSeg('mode-seg', 'mode');

// Map Selector
document.querySelectorAll('.map-card').forEach(card => {
  card.onclick = () => {
    selectedMapMode = card.dataset.map;
    document.querySelectorAll('.map-card').forEach(c => c.classList.remove('selected'));
    card.classList.add('selected');
  };
});
