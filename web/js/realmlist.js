// ==========================================
// 7b. REALM LIST (VoiceOver-friendly way to play without the map canvas)
// ==========================================
// Lists your units and cities, enemies in sight, and, for the selected unit,
// every move and attack as a described button. Activating an entry does the
// same as tapping that tile on the map.
const DIRS = { '0,-1': 'up', '1,-1': 'up right', '1,0': 'right', '1,1': 'down right', '0,1': 'down', '-1,1': 'down left', '-1,0': 'left', '-1,-1': 'up left' };

// Screen direction from one tile to another (the map is drawn as a diamond)
function describeDirection(from, to) {
  const sx = (to.x - from.x) - (to.y - from.y), sy = (to.x - from.x) + (to.y - from.y);
  const d = DIRS[`${Math.sign(sx)},${Math.sign(sy)}`] || 'here';
  const steps = chebyshev(from.x, from.y, to.x, to.y);
  return `${steps} tile${steps === 1 ? '' : 's'} ${d}`;
}

function describeTile(t) {
  const bits = [t.terrain];
  if (t.hasVillage) bits.push('village');
  if (t.cityRuin) bits.push('ruined city');
  if (t.ridge) bits.push('impassable ridge');
  if (t.battlefield) bits.push('battlefield');
  if (t.ruins) bits.push('ancient ruins');
  if (t.hasGold) bits.push('gold ore');
  const c = getCityAt(t.x, t.y);
  if (c) bits.push(`${c.name} (${state.players[c.owner].faction.name})`);
  return bits.join(', ');
}

function openRealmList() {
  renderRealmList();
  document.getElementById('realm-list-screen').style.display = 'flex';
  const first = document.querySelector('#realm-list-body button');
  if (first) first.focus();
}
function closeRealmList() { document.getElementById('realm-list-screen').style.display = 'none'; }

function renderRealmList() {
  const pid = me();
  const sel = state.selectedUnit && state.selectedUnit.owner === pid ? state.selectedUnit : null;
  const item = (action, iconName, label, detail) =>
    `<button class="list-item" data-action="${action}">${icon(iconName)}<span><b>${label}</b><small>${detail}</small></span></button>`;
  let html = '';
  if (sel) {
    const moves = state.validMoves.map(m => item(`go:${m.x},${m.y}`, 'next', `Move ${describeDirection(sel, m)}`, describeTile(state.map[m.y][m.x]))).join('');
    const attacks = state.validAttacks.map(a => {
      const e = getUnitAt(a.x, a.y), p = combatPreview(sel, e);
      return item(`go:${a.x},${a.y}`, 'warrior', `Attack ${state.players[e.owner].faction.name} ${e.name}, ${describeDirection(sel, a)}`,
        `${e.hp} HP. You deal ${p.dmg}${p.kills ? ' (destroys it)' : ''}${p.counter ? `, it strikes back for ${p.counter}` : ''}`);
    }).join('');
    html += `<h4>${sel.name} at ${sel.x}, ${sel.y}</h4>` + (attacks || moves ? `<div class="list-group">${attacks}${moves}</div>` : '<p class="codex-note">No moves left this turn.</p>');
  }
  const units = state.units.filter(u => u.owner === pid);
  html += `<h4>Your units (${units.length}/${unitCap(pid)})</h4><div class="list-group">` + units.map(u => {
    const status = u.moved && u.attacked ? 'done' : (u.moved ? 'moved' : 'ready');
    return item(`go:${u.x},${u.y}`, UNIT_ICON[u.type], `${u.name}, ${status}`, `${u.hp} of ${u.maxHp} HP, at ${u.x}, ${u.y}, ${describeTile(state.map[u.y][u.x])}`);
  }).join('') + '</div>';
  const cities = state.cities.filter(c => c.owner === pid);
  html += `<h4>Your cities (${cities.length})</h4><div class="list-group">` + cities.map(c =>
    item(`go:${c.x},${c.y}`, c.isCapital ? 'crown' : 'castle', `${c.name}, level ${c.level}`,
      `${c.pop} of ${c.maxPop} growth${c.pendingRewards && c.pendingRewards.length ? ', reward waiting' : ''}${getUnitAt(c.x, c.y) ? ', occupied' : ', can train'}`)).join('') + '</div>';
  const foes = state.units.filter(u => u.owner !== pid && canSee(pid, u.x, u.y));
  if (foes.length) {
    const anchor = sel || cities.find(c => c.isCapital) || cities[0] || foes[0];
    html += `<h4>Enemies in sight (${foes.length})</h4><div class="list-group">` + foes.map(e =>
      item(`go:${e.x},${e.y}`, UNIT_ICON[e.type], `${state.players[e.owner].faction.name} ${e.name}`, `${e.hp} HP, ${describeDirection(anchor, e)}`)).join('') + '</div>';
  }
  document.getElementById('realm-list-body').innerHTML = html;
}

document.getElementById('realm-list-body').onclick = e => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const [x, y] = btn.dataset.action.slice(3).split(',').map(Number);
  const wasAction = state.selectedUnit && [...state.validMoves, ...state.validAttacks].some(m => m.x === x && m.y === y);
  centerCameraOn(x, y);
  selectTile(x, y);
  updateHUD();
  if (state.gameOver) { closeRealmList(); showGameOver(); return; }
  // After a move or attack, stay in the list so the next action can be chosen
  if (wasAction) { renderRealmList(); showToast(document.getElementById('sel-title').textContent); } else closeRealmList();
};
document.getElementById('btn-list-close').onclick = closeRealmList;
document.getElementById('btn-realm-list').onclick = openRealmList;
