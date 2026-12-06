// ==========================================
// 7b. REALM LIST (VoiceOver-friendly way to play without the map canvas)
// ==========================================
// Lists your units and cities, enemies in sight, and, for the selected unit,
// every move and attack as a described button. Activating an entry does the
// same as tapping that tile on the map.
const DIRS = { '0,-1': 'up', '1,-1': 'upRight', '1,0': 'right', '1,1': 'downRight', '0,1': 'down', '-1,1': 'downLeft', '-1,0': 'left', '-1,-1': 'upLeft' };

// Screen direction from one tile to another (the map is drawn as a diamond)
function describeDirection(from, to) {
  const sx = (to.x - from.x) - (to.y - from.y), sy = (to.x - from.x) + (to.y - from.y);
  const key = DIRS[`${Math.sign(sx)},${Math.sign(sy)}`];
  const dir = key ? t('list.dir.' + key) : t('list.here');
  const steps = chebyshev(from.x, from.y, to.x, to.y);
  return steps === 1 ? t('list.tilesOne', { dir }) : t('list.tilesMany', { n: steps, dir });
}

function describeTile(tile) {
  const bits = [t('terrain.' + tile.terrain)];
  if (tile.hasVillage) bits.push(t('tile.village'));
  if (tile.cityRuin) bits.push(t('tile.cityRuin', { name: tile.ruinName || t('tile.cityRuinOld') }));
  if (tile.ridge) bits.push(t('tile.ridge'));
  if (tile.battlefield) bits.push(t('tile.battlefield'));
  if (tile.ruins) bits.push(t('tile.ruins'));
  if (tile.hasGold) bits.push(t('tile.goldOre'));
  const c = getCityAt(tile.x, tile.y);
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
    const moves = state.validMoves.map(m => item(`go:${m.x},${m.y}`, 'next', t('list.move', { dir: describeDirection(sel, m) }), describeTile(state.map[m.y][m.x]))).join('');
    const attacks = state.validAttacks.map(a => {
      const e = getUnitAt(a.x, a.y), p = combatPreview(sel, e);
      return item(`go:${a.x},${a.y}`, 'warrior', t('list.attack', { faction: state.players[e.owner].faction.name, unit: unitName(e), dir: describeDirection(sel, a) }),
        t('list.attackDetail', { hp: e.hp, dmg: p.dmg, kill: p.kills ? t('list.kills') : '', counter: p.counter ? t('list.counter', { n: p.counter }) : '' }));
    }).join('');
    html += `<h4>${t('list.selAt', { name: unitName(sel), x: sel.x, y: sel.y })}</h4>` + (attacks || moves ? `<div class="list-group">${attacks}${moves}</div>` : `<p class="codex-note">${t('list.noMoves')}</p>`);
  }
  const units = state.units.filter(u => u.owner === pid);
  html += `<h4>${t('list.yourUnits', { n: units.length, cap: unitCap(pid) })}</h4><div class="list-group">` + units.map(u => {
    const status = u.moved && u.attacked ? 'done' : (u.moved ? 'moved' : 'ready');
    return item(`go:${u.x},${u.y}`, UNIT_ICON[u.type], t('list.unitStatus', { name: unitName(u), status: t('unit.status.' + status) }), t('list.unitDetail', { hp: u.hp, max: u.maxHp, x: u.x, y: u.y, tile: describeTile(state.map[u.y][u.x]) }));
  }).join('') + '</div>';
  const cities = state.cities.filter(c => c.owner === pid);
  html += `<h4>${t('list.yourCities', { n: cities.length })}</h4><div class="list-group">` + cities.map(c =>
    item(`go:${c.x},${c.y}`, c.isCapital ? 'crown' : 'castle', t('list.cityTitle', { name: c.name, level: c.level }),
      t('list.cityDetail', { pop: c.pop, max: c.maxPop, extra: (c.pendingRewards && c.pendingRewards.length ? t('list.rewardWaiting') : '') + (getUnitAt(c.x, c.y) ? t('list.occupied') : t('list.canTrain')) }))).join('') + '</div>';
  const foes = state.units.filter(u => u.owner !== pid && canSee(pid, u.x, u.y));
  if (foes.length) {
    const anchor = sel || cities.find(c => c.isCapital) || cities[0] || foes[0];
    html += `<h4>${t('list.enemies', { n: foes.length })}</h4><div class="list-group">` + foes.map(e =>
      item(`go:${e.x},${e.y}`, UNIT_ICON[e.type], `${state.players[e.owner].faction.name} ${unitName(e)}`, t('list.foeDetail', { hp: e.hp, dir: describeDirection(anchor, e) }))).join('') + '</div>';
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
