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
      <div class="faction-desc">${perkText(f.id)}</div>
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
  // Premade worlds have six capital sites: more rivals than that are not offered
  const cap = maxRivals(selectedMapMode);
  const wanted = setupSettings.opponents || DEFAULT_SETTINGS.opponents;
  const opp = Math.min(wanted, cap);
  document.querySelectorAll('#opponents-seg .seg-btn').forEach(b => {
    const n = Number(b.dataset.opponents);
    b.disabled = n > cap;
    b.classList.toggle('selected', n === opp); b.setAttribute('aria-checked', String(n === opp));
  });
  const note = document.getElementById('opponents-note');
  if (note) {
    note.hidden = cap >= FACTIONS.length - 1 && opp <= 6;
    if (cap < FACTIONS.length - 1) {
      note.textContent = t('setup.premadeCap', { n: cap + 1, r: cap }) + (wanted > cap ? ' ' + t('setup.usingMax', { r: cap }) : '');
    } else {
      note.textContent = t('setup.boardGrows');
    }
  }
  const realms = opp + 1;
  document.querySelectorAll('[data-chip]').forEach(c => { const n = boardSize(c.dataset.chip, size, Math.min(realms, maxRivals(c.dataset.chip) + 1)); c.textContent = `${n}×${n}`; });
  ['s', 'm', 'l'].forEach(k => {
    const n = boardSize(selectedMapMode, k, realms);
    const hint = k === 's' ? 'setup.size.sHint' : (k === 'l' ? 'setup.size.lHint' : 'setup.size.mHint');
    document.getElementById('size-' + k).textContent = t(hint, { n });
  });
  // Every human needs a realm: pass-and-play players count against the rivals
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

function refreshSetupI18n() {
  document.querySelectorAll('.faction-card').forEach(card => {
    const desc = card.querySelector('.faction-desc');
    if (desc && card.dataset.realm) desc.textContent = perkText(card.dataset.realm);
  });
  document.querySelectorAll('.map-card').forEach(card => {
    const sub = card.querySelector('.map-sub');
    const key = card.dataset.map;
    if (sub && key && !sub.hasAttribute('data-i18n')) sub.textContent = mapBlurb(key);
  });
}
