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
  const tile = state.selectedTile;
  const ui = panelUI();
  ui.actions.innerHTML = '';
  document.getElementById('sel-coords').textContent = `(${tile.x}, ${tile.y})`;

  const unit = visibleUnitAt(me(), tile.x, tile.y);
  const city = getCityAt(tile.x, tile.y);
  if (unit) unitPanel(ui, unit, tile, city);
  else if (city) cityPanel(ui, city);
  else tilePanel(ui, tile);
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

function unitPanel(ui, unit, tile, city) {
  const faction = state.players[unit.owner].faction;
  const mine = unit.owner === me();
  ui.setBadge(UNIT_ICON[unit.type], faction);
  ui.title.textContent = `${unit.name} · ${faction.name}`;
  const statusKey = mine ? (unit.moved && unit.attacked ? 'done' : (unit.moved ? 'moved' : 'ready')) : '';
  ui.desc.innerHTML = ui.stat('heart', `${unit.hp}/${unit.maxHp}`) + ui.stat('warrior', unit.atk) + ui.stat('shield', unitDefence(unit)) +
    ui.stat('range', unit.range) +
    (unit.veteran ? ui.stat('star', t('unit.veteranLabel')) : (unit.kills ? ui.stat('skull', `${unit.kills}/${VETERAN_KILLS}`) : '')) +
    (statusKey ? `<span class="sel-status ${statusKey}">${t('unit.status.' + statusKey)}</span>` : '');

  // Found a city on a village, or capture an enemy city. The unit must start
  // its turn on the tile (it can't move and capture in the same turn).
  if (mine && !unit.moved && !unit.attacked) {
    if (tile.cityRuin) {
      ui.addButton('castle', t('act.reviveNamed', { name: tile.ruinName || t('act.revive'), level: CITY_RUIN_LEVEL }), CITY_RUIN_COST, () => { const n = reviveCity(unit); showToast(t('toast.revive', { name: n, level: CITY_RUIN_LEVEL }), 'castle'); }, { gold: true, disabled: state.players[unit.owner].gold < CITY_RUIN_COST });
    } else if (tile.hasVillage) {
      ui.addButton('flag', t('act.foundCity'), null, () => { foundCity(unit); showToast(t('toast.founded')); }, { gold: true });
    } else if (city && city.owner !== unit.owner) {
      ui.addButton('crown', t('act.capture'), null, () => { const n = city.name; captureCity(unit, city); showToast(t('toast.captured', { name: n })); }, { gold: true });
    }
  } else if (mine && tile.cityRuin) {
    ui.desc.innerHTML += `<div class="sel-hint">${t('hint.reviveNext', { cost: CITY_RUIN_COST })}</div>`;
  } else if (mine && (tile.hasVillage || (city && city.owner !== unit.owner))) {
    ui.desc.innerHTML += `<div class="sel-hint">${t('hint.captureNext')}</div>`;
  }
  if (unit.land) ui.desc.innerHTML += `<div class="sel-hint">${t('hint.aboard', { name: unit.land.name })}</div>`;
}

function cityPanel(ui, city) {
  const faction = state.players[city.owner].faction;
  const pid = me();
  ui.setBadge(city.isCapital ? 'crown' : 'castle', faction);
  ui.title.textContent = city.name;
  ui.desc.innerHTML = `<span class="sel-stat">${faction.name}</span>` + ui.stat('castle', t('city.level', { n: city.level })) +
    ui.stat('farm', `${city.pop}/${city.maxPop}`) + ui.stat('gold', t('city.income', { n: cityIncome(city) })) +
    (city.walls ? ui.stat('shield', t('city.wallsLabel')) : '');
  if (city.owner !== pid) return;
  if (besieged(city)) ui.desc.innerHTML += `<div class="sel-hint">${t('hint.siege')}</div>`;
  else if (walled(city) && enemyAtGates(city)) ui.desc.innerHTML += `<div class="sel-hint">${t('hint.walls')}</div>`;
  const army = state.units.filter(u => u.owner === pid).length, cap = unitCap(pid);
  ui.desc.innerHTML += ui.stat('warrior', t('city.army', { army, cap }));

  if (city.pendingRewards && city.pendingRewards.length) {
    ui.desc.innerHTML += `<div class="sel-hint">${t('hint.reward', { level: city.pendingRewards[0] })}</div>`;
    rewardsFor(city.pendingRewards[0]).forEach(r => {
      ui.addButton(r.icon, `${t('reward.' + r.id + '.name')} · ${t('reward.' + r.id + '.text')}`, null, () => { chooseCityReward(city, r.id); showToast(t('toast.rewardPicked', { city: city.name, name: t('reward.' + r.id + '.name') }), 'star'); revealFog(pid); }, { gold: true });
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
      ui.addButton('lock', t('act.needsLevel', { name: spec.name, level: spec.minLevel }), null, () => showToast(t('toast.needsLevel', { name: spec.name, level: spec.minLevel }), 'castle'), { locked: true });
      return;
    }
    const at = typeKey === 'warship' ? harbourFor(city) : { x: city.x, y: city.y };
    if (!at) {
      ui.addButton('anchor', t('act.needsHarbour', { name: spec.name }), null, () => showToast(t('toast.needsHarbour'), 'anchor'), { locked: true });
      return;
    }
    ui.addButton(UNIT_ICON[typeKey], spec.name, cost, () => {
      state.players[pid].gold -= cost;
      spawnUnit(pid, typeKey, at.x, at.y);
      state.selectedUnit = getUnitAt(at.x, at.y);
      computeUnitActions(state.selectedUnit);
      showToast(t('toast.trained', { name: spec.name }));
    }, { disabled: state.players[pid].gold < cost || army >= cap || (typeKey === 'dragon' && dragonCount(pid) >= DRAGON_CAP) });
  });
  if (army >= cap) ui.desc.innerHTML += `<div class="sel-hint">${t('hint.armyCap')}</div>`;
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

function tilePanel(ui, tile) {
  const pid = me();
  const terrainLabel = tile.ridge ? t('tile.ridge') : t('terrain.' + tile.terrain);
  const terrainIcon = { water: 'water', forest: 'tree', mountain: 'mountain' }[tile.terrain] || 'map';
  const feature = tile.harbour ? 'anchor' : tile.fish ? 'fish' : tile.cityRuin ? 'castle' : tile.battlefield ? 'flag' : tile.ruins ? 'ruins' : tile.hasVillage ? 'village' : tile.hasGold ? 'gold' : tile.farm ? 'farm' : null;
  ui.setBadge(feature || terrainIcon, tile.owner !== null ? state.players[tile.owner].faction : null);
  ui.title.textContent = [terrainLabel, tile.hasGold && t('tile.goldOre'), tile.hasVillage && t('tile.village'), tile.ruins && t('tile.ruins'), tile.cityRuin && t('tile.cityRuin', { name: tile.ruinName || t('tile.cityRuinOld') }), tile.battlefield && t('tile.battlefield'), tile.crown && t('tile.crown')].filter(Boolean).join(' · ');
  const textKey = tile.ridge ? 'ridge' : tile.cityRuin ? 'cityRuin' : tile.battlefield ? 'battlefield' : tile.harbour ? 'harbour' : tile.fish ? 'fish' : tile.terrain === TERRAIN.WATER ? 'water' : tile.ruins ? 'ruins' : tile.hasGold ? 'gold' : tile.terrain === TERRAIN.FOREST ? 'forest'
    : tile.hasVillage ? 'village' : tile.farm ? 'farm' : tile.terrain === TERRAIN.PLAINS ? 'plains' : 'other';
  ui.desc.textContent = tile.crown ? t('crown.panel', { opens: DOMINION.opens, rounds: DOMINION.rounds, status: crownText() }) : (typeof TILE_TEXT[textKey] === 'function' ? TILE_TEXT[textKey]() : (textKey==='cityRuin' ? t('tileText.cityRuin', { cost: CITY_RUIN_COST, level: CITY_RUIN_LEVEL }) : t('tileText.' + textKey)));

  // Harvest Gold Ore, Forest or a Plains Farm inside your borders
  if (tile.owner !== pid) return;
  const h = harvestOption(tile, pid);
  const kind = harvestKind(tile);
  if (h) {
    ui.addButton(h.icon, h.label, h.cost, () => { harvestTile(pid, tile); showToast(h.done); },
      { gold: true, disabled: state.players[pid].gold < h.cost });
  } else if (kind) {
    ui.addButton('lock', t('harvest.needs', { label: kind.label, tech: TECHS[kind.tech].name }), null, () => openResearch(kind.tech), {});
  }
}
