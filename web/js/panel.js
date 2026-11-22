// ==========================================
// 4c. SELECTION PANEL (bottom sheet)
// ==========================================
// Shows what is on the selected tile and the actions for it. One renderer per
// kind of selection (unit, city, empty tile); they share the small helpers in ui.
function renderSelectionPanel() {
  requestRender();
  updateReadyCount();
  tutorialTick();
  tipsTick();
  const panel = document.getElementById('selection-panel');
  if (!state.selectedTile) {
    panel.style.display = 'none';
    return;
  }
  panel.style.display = 'flex';
  const t = state.selectedTile;
  const ui = panelUI();
  ui.actions.innerHTML = '';
  document.getElementById('sel-coords').textContent = `(${t.x}, ${t.y})`;

  const unit = visibleUnitAt(me(), t.x, t.y);
  const city = getCityAt(t.x, t.y);
  if (unit) unitPanel(ui, unit, t, city);
  else if (city) cityPanel(ui, city);
  else tilePanel(ui, t);
}

function panelUI() {
  const badge = document.getElementById('sel-badge');
  const ui = {
    title: document.getElementById('sel-title'),
    desc: document.getElementById('sel-desc'),
    actions: document.getElementById('sel-actions'),
    setBadge(iconName, faction) {
      badge.innerHTML = icon(iconName);
      badge.style.setProperty('--realm', faction ? faction.color : '#334155');
      badge.style.setProperty('--realm-dark', faction ? faction.dark : '#e2e8f0');
    },
    stat: (iconName, text) => `<span class="sel-stat">${icon(iconName)}${text}</span>`,
    // An action button: runs onClick, then refreshes HUD, panel and save
    addButton(iconName, label, cost, onClick, { gold = false, disabled = false, locked = false } = {}) {
      const btn = document.createElement('button');
      btn.className = 'act-btn' + (gold ? ' gold' : '') + (locked ? ' locked' : '');
      btn.innerHTML = `${icon(iconName)}<span>${label}</span>${cost !== null ? `<span class="cost">${icon('gold')}${cost}</span>` : ''}`;
      btn.disabled = disabled;
      btn.onclick = () => {
        onClick();
        updateHUD();
        renderSelectionPanel();
        saveGame();
        if (state.gameOver) showGameOver();
      };
      ui.actions.appendChild(btn);
    }
  };
  return ui;
}

function unitPanel(ui, unit, t, city) {
  const faction = state.players[unit.owner].faction;
  const mine = unit.owner === me();
  ui.setBadge(UNIT_ICON[unit.type], faction);
  ui.title.textContent = `${unit.name} · ${faction.name}`;
  const status = mine ? (unit.moved && unit.attacked ? 'Done' : (unit.moved ? 'Moved' : 'Ready')) : '';
  ui.desc.innerHTML = ui.stat('heart', `${unit.hp}/${unit.maxHp}`) + ui.stat('warrior', unit.atk) + ui.stat('shield', unitDefence(unit)) +
    ui.stat('range', unit.range) +
    (unit.veteran ? ui.stat('star', 'Veteran') : (unit.kills ? ui.stat('skull', `${unit.kills}/${VETERAN_KILLS}`) : '')) +
    (status ? `<span class="sel-status ${status.toLowerCase()}">${status}</span>` : '');

  // Found a city on a village, or capture an enemy city. The unit must start
  // its turn on the tile (it can't move and capture in the same turn).
  if (mine && !unit.moved && !unit.attacked) {
    if (t.cityRuin) {
      ui.addButton('castle', `Revive ${t.ruinName || 'City'} · level ${CITY_RUIN_LEVEL}`, CITY_RUIN_COST, () => { const n = reviveCity(unit); showToast(`${n} rises again as a level ${CITY_RUIN_LEVEL} city!`, 'castle'); }, { gold: true, disabled: state.players[unit.owner].gold < CITY_RUIN_COST });
    } else if (t.hasVillage) {
      ui.addButton('flag', 'Found City', null, () => { foundCity(unit); showToast('New City established!'); }, { gold: true });
    } else if (city && city.owner !== unit.owner) {
      ui.addButton('crown', 'Capture City', null, () => { const n = city.name; captureCity(unit, city); showToast(`Captured ${n}!`); }, { gold: true });
    }
  } else if (mine && t.cityRuin) {
    ui.desc.innerHTML += `<div class="sel-hint">Ruined city: revive it next turn for ${CITY_RUIN_COST} gold</div>`;
  } else if (mine && (t.hasVillage || (city && city.owner !== unit.owner))) {
    ui.desc.innerHTML += '<div class="sel-hint">Capture available next turn</div>';
  }
  if (unit.land) ui.desc.innerHTML += `<div class="sel-hint">Aboard a boat: sail the water, then step onto land to go ashore as a ${unit.land.name}</div>`;
}

function cityPanel(ui, city) {
  const faction = state.players[city.owner].faction;
  const pid = me();
  ui.setBadge(city.isCapital ? 'crown' : 'castle', faction);
  ui.title.textContent = city.name;
  ui.desc.innerHTML = `<span class="sel-stat">${faction.name}</span>` + ui.stat('castle', `Level ${city.level}`) +
    ui.stat('farm', `${city.pop}/${city.maxPop}`) + ui.stat('gold', `+${cityIncome(city)}/turn`) +
    (city.walls ? ui.stat('shield', 'Walls') : '');
  if (city.owner !== pid) return;
  if (besieged(city)) ui.desc.innerHTML += '<div class="sel-hint">Under siege: an enemy next to the city stops its gold. Drive it off; Walls (Masonry) keep it paid.</div>';
  else if (walled(city) && enemyAtGates(city)) ui.desc.innerHTML += '<div class="sel-hint">Enemy at the gates: your Walls keep the gold coming.</div>';
  const army = state.units.filter(u => u.owner === pid).length, cap = unitCap(pid);
  ui.desc.innerHTML += ui.stat('warrior', `Army ${army}/${cap}`);

  if (city.pendingRewards && city.pendingRewards.length) {
    ui.desc.innerHTML += `<div class="sel-hint">Level ${city.pendingRewards[0]} reward: choose one</div>`;
    rewardsFor(city.pendingRewards[0]).forEach(r => {
      ui.addButton(r.icon, `${r.name} · ${r.text}`, null, () => { chooseCityReward(city, r.id); showToast(`${city.name}: ${r.name}!`, 'star'); revealFog(pid); }, { gold: true });
    });
    return;
  }
  Object.keys(UNIT_TYPES).forEach(typeKey => {
    const spec = UNIT_TYPES[typeKey];
    const cost = unitCost(pid, typeKey);
    if (!canTrain(pid, typeKey)) {
      const tech = unitTech(typeKey);
      ui.addButton('lock', `${spec.name} · ${TECHS[tech].name}`, null, () => openResearch(tech), { locked: true });
      return;
    }
    if (!cityCanTrain(city, typeKey)) {
      ui.addButton('lock', `${spec.name} · needs a level ${spec.minLevel} city`, null, () => showToast(`${spec.name}s are trained only in a level ${spec.minLevel} city. Grow this city first.`, 'castle'), { locked: true });
      return;
    }
    const at = typeKey === 'warship' ? harbourFor(city) : { x: city.x, y: city.y };
    if (!at) {
      ui.addButton('anchor', `${spec.name} · needs a free harbour nearby`, null, () => showToast('Build a Harbour on water inside your borders (Seafaring).', 'anchor'), { locked: true });
      return;
    }
    ui.addButton(UNIT_ICON[typeKey], spec.name, cost, () => {
      state.players[pid].gold -= cost;
      spawnUnit(pid, typeKey, at.x, at.y);
      state.selectedUnit = getUnitAt(at.x, at.y);
      computeUnitActions(state.selectedUnit);
      showToast(`Trained ${spec.name}!`);
    }, { disabled: state.players[pid].gold < cost || army >= cap || (typeKey === 'dragon' && dragonCount(pid) >= DRAGON_CAP) });
  });
  if (army >= cap) ui.desc.innerHTML += '<div class="sel-hint">Army at its limit: grow or found cities to support more units</div>';
}

const TILE_TEXT = {
  ruins: 'Move a unit here to explore. Ruins hold gold, lost knowledge, maps or recruits.',
  gold: 'Rich gold vein! Mine for +4 Gold & +2 City Pop.',
  forest: 'Dense woodland. Harvest for +1 City Pop.',
  village: 'Move a unit here, then found a city next turn.',
  farm: 'Farmland feeding your city.',
  plains: 'Open plains. Build a Farm for +1 City Pop.',
  harbour: 'Harbour. Land units that step here board a boat; cities nearby can launch Warships.',
  fish: 'Fish shoals. With Seafaring, catch them for +1 City Pop.',
  water: 'Open water. With Seafaring, build a Harbour here inside your borders.',
  battlefield: 'Battlefield mud. When a fight involves a unit on this patch, every unit standing on the patch becomes a Veteran: +5 max HP, fully healed.',
  ridge: 'Impassable peaks. No unit can enter or fly over them: go round by the pass (battlefield mud).',
  get cityRuin() { return `A fallen city. A unit that starts its turn here can revive it for ${CITY_RUIN_COST} gold as a level ${CITY_RUIN_LEVEL} city.`; },
  other: 'Open realm territory.'
};

function tilePanel(ui, t) {
  const pid = me();
  const terrainLabel = t.ridge ? 'Great Wall ridge' : t.terrain.charAt(0).toUpperCase() + t.terrain.slice(1);
  const terrainIcon = { water: 'water', forest: 'tree', mountain: 'mountain' }[t.terrain] || 'map';
  const feature = t.harbour ? 'anchor' : t.fish ? 'fish' : t.cityRuin ? 'castle' : t.battlefield ? 'flag' : t.ruins ? 'ruins' : t.hasVillage ? 'village' : t.hasGold ? 'gold' : t.farm ? 'farm' : null;
  ui.setBadge(feature || terrainIcon, t.owner !== null ? state.players[t.owner].faction : null);
  ui.title.textContent = `${terrainLabel}${t.hasGold ? ' · Gold Ore' : ''}${t.hasVillage ? ' · Village' : ''}${t.ruins ? ' · Ancient Ruins' : ''}${t.cityRuin ? ` · Ruined city of ${t.ruinName || 'old'}` : ''}${t.battlefield ? ' · Battlefield' : ''}`;
  const textKey = t.ridge ? 'ridge' : t.cityRuin ? 'cityRuin' : t.battlefield ? 'battlefield' : t.harbour ? 'harbour' : t.fish ? 'fish' : t.terrain === TERRAIN.WATER ? 'water' : t.ruins ? 'ruins' : t.hasGold ? 'gold' : t.terrain === TERRAIN.FOREST ? 'forest'
    : t.hasVillage ? 'village' : t.farm ? 'farm' : t.terrain === TERRAIN.PLAINS ? 'plains' : 'other';
  ui.desc.textContent = TILE_TEXT[textKey];

  // Harvest Gold Ore, Forest or a Plains Farm inside your borders
  if (t.owner !== pid) return;
  const h = harvestOption(t, pid);
  const kind = harvestKind(t);
  if (h) {
    ui.addButton(h.icon, h.label, h.cost, () => { harvestTile(pid, t); showToast(h.done); },
      { gold: true, disabled: state.players[pid].gold < h.cost });
  } else if (kind) {
    ui.addButton('lock', `${kind.label} · needs ${TECHS[kind.tech].name}`, null, () => openResearch(kind.tech), {});
  }
}
