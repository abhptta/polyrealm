// ==========================================
// 2. STATE & UI INITIALIZATION
// ==========================================
let selectedFactionId = 'gondor';
let selectedMapMode = 'sw_mountains';

let state = {
  gridSize: 30,
  map: [],
  units: [],
  cities: [],
  players: [],
  turn: 1,
  mapMode: 'sw_mountains',
  gameOver: null, // null while playing, otherwise 'victory' | 'defeat'
  selectedTile: null,
  selectedUnit: null,
  validMoves: [],
  validAttacks: [],
  camera: { x: 0, y: 0, zoom: 1 }
};

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.style.opacity = '1';
  clearTimeout(el._timer);
  el._timer = setTimeout(() => { el.style.opacity = '0'; }, 2400);
}

// Build Faction Cards
const factionGrid = document.getElementById('faction-grid');
FACTIONS.forEach(f => {
  const card = document.createElement('div');
  card.className = 'faction-card' + (f.id === selectedFactionId ? ' selected' : '');
  card.innerHTML = `
    <div class="faction-header">
      <span class="faction-dot" style="background:${f.color}; box-shadow:0 0 8px ${f.color};"></span>
      <span>${f.name}</span>
    </div>
    <div class="faction-desc">${f.bonus}</div>
  `;
  card.onclick = () => {
    selectedFactionId = f.id;
    document.querySelectorAll('.faction-card').forEach(c => c.classList.remove('selected'));
    card.classList.add('selected');
  };
  factionGrid.appendChild(card);
});

// Map Selector
document.querySelectorAll('.map-card').forEach(card => {
  card.onclick = () => {
    selectedMapMode = card.dataset.map;
    document.querySelectorAll('.map-card').forEach(c => c.classList.remove('selected'));
    card.classList.add('selected');
  };
});
