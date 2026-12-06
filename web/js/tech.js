// ==========================================
// 4b. RESEARCH (tech tree)
// ==========================================
// Five branches. A tech needs the one before it in its branch, plus any listed
// in `also` (late techs draw on other branches). Cost grows with
// the number of cities you own, so a wide empire researches more slowly:
//   cost = tier × cities + 3   (Azure Imperium pays 25% less, rounded up)
const TECHS = {
  farming:   { name: 'Farming',    tier: 1, req: null,       icon: 'farm',    unlocks: 'Build Farms on plains' },
  masonry:   { name: 'Masonry',    tier: 2, req: 'farming',  icon: 'castle',  unlocks: 'City walls: your units defend +50% in your cities, and a siege does not stop their gold' },
  riding:    { name: 'Riding',     tier: 1, req: null,       icon: 'rider',   unlocks: 'Rider', unit: 'rider' },
  chivalry:  { name: 'Chivalry',   tier: 2, req: 'riding',   icon: 'knight',  unlocks: 'Knight', unit: 'knight' },
  dragonlore:{ name: 'Dragonlore', tier: 5, req: 'chivalry', also: ['siegecraft', 'smithing'], icon: 'dragon', unlocks: 'Dragon (one per realm, trained in a level 4 city)', unit: 'dragon' },
  archery:   { name: 'Archery',    tier: 1, req: null,       icon: 'archer',  unlocks: 'Archer', unit: 'archer' },
  forestry:  { name: 'Forestry',   tier: 2, req: 'archery',  icon: 'axe',     unlocks: 'Axeman; Harvest Timber; +25% defence in forests', unit: 'axeman' },
  mining:    { name: 'Mining',     tier: 1, req: null,       icon: 'pick',    unlocks: 'Mine Gold ore' },
  bronzework:{ name: 'Bronzework', tier: 2, req: 'mining',   icon: 'warrior', unlocks: 'New Warriors get +1 attack' },
  phalanx:   { name: 'Phalanx',    tier: 4, req: 'bronzework', also: ['smithing'], icon: 'spartan', unlocks: 'Spartan', unit: 'spartan' },
  siegecraft:{ name: 'Siegecraft', tier: 3, req: 'masonry',  icon: 'catapult', unlocks: 'Catapult (siege engine)', unit: 'catapult' },
  drill:     { name: 'Drill',      tier: 1, req: null,       icon: 'spearman', unlocks: 'Spearman', unit: 'spearman' },
  smithing:  { name: 'Smithing',   tier: 2, req: 'drill',    icon: 'swordsman', unlocks: 'Swordsman', unit: 'swordsman' },
  fury:      { name: 'Battle Fury', tier: 3, req: 'smithing', icon: 'berserker', unlocks: 'Berserker', unit: 'berserker' },
  seafaring: { name: 'Seafaring',  tier: 3, req: 'forestry', icon: 'anchor',  unlocks: 'Harbours (units board boats), Warship, catch Fish', unit: 'warship' }
};
// Columns of the research screen, top to bottom
const TECH_BRANCHES = [['farming', 'masonry', 'siegecraft'], ['riding', 'chivalry', 'dragonlore'], ['archery', 'forestry', 'seafaring'], ['mining', 'bronzework', 'phalanx'], ['drill', 'smithing', 'fury']];
// Each realm starts knowing the craft of its vanguard
const START_TECH = { gondor: 'farming', rohan: 'riding', elves: 'archery', dwarves: 'mining', mordor: 'mining', azure: 'archery', samurai: 'drill', indian: 'farming', chinese: 'archery', knights: 'riding' };

const hasTech = (pid, id) => state.players[pid].techs.includes(id);

function techCost(pid, id) {
  const cities = Math.max(1, state.cities.filter(c => c.owner === pid).length);
  let cost = TECHS[id].tier * cities + 3;
  if (state.players[pid].faction.id === 'azure') cost = Math.ceil(cost * 0.75);
  // Extreme AI realms research cheaper (never the humans)
  const off = !isHuman(pid) && difficulty(pid).techDiscount;
  return off ? Math.max(1, Math.ceil(cost * (1 - off))) : cost;
}

// 'owned' | 'available' | 'locked'
// Every tech this one needs: the one before it in its branch and any in `also`
const techReqs = id => [TECHS[id].req, ...(TECHS[id].also || [])].filter(Boolean);

function techState(pid, id) {
  if (hasTech(pid, id)) return 'owned';
  return techReqs(id).every(r => hasTech(pid, r)) ? 'available' : 'locked';
}

function research(pid, id) {
  const p = state.players[pid];
  const cost = techCost(pid, id);
  if (techState(pid, id) !== 'available' || p.gold < cost) return false;
  p.gold -= cost;
  p.techs.push(id);
  return true;
}

// Which tech a unit type needs (warriors need none)
function unitTech(type) {
  return Object.keys(TECHS).find(id => TECHS[id].unit === type) || null;
}

function canTrain(pid, type) {
  const t = unitTech(type);
  return !t || hasTech(pid, t);
}

// Some units also need a grown city (the Dragon needs a level 4 roost)
const cityCanTrain = (city, type) => city.level >= (UNIT_TYPES[type].minLevel || 1);

// ---- Research screen ----
let techFocus = null;

function openResearch(focusId) {
  if (!state.map.length || state.gameOver) return;
  techFocus = focusId || techFocus || Object.keys(TECHS).find(id => techState(me(), id) === 'available') || 'farming';
  renderResearch();
  document.getElementById('research-screen').style.display = 'flex';
  tutorialTick();
}

function closeResearch() {
  document.getElementById('research-screen').style.display = 'none';
  tutorialTick();
}

function renderResearch() {
  const player = state.players[me()];
  const card = document.querySelector('#research-screen .research-card');
  card.style.setProperty('--realm', player.faction.color);
  document.getElementById('research-gold').innerHTML = `${icon('gold')} ${player.gold}`;
  document.getElementById('tech-grid').innerHTML = TECH_BRANCHES.map(col => `<div class="tech-col">${col.map(id => {
    const tech = TECHS[id], st = techState(me(), id);
    const tail = st === 'owned' ? t('research.known') : (st === 'locked' ? `${icon('lock')} ${techCost(me(), id)}` : `${icon('gold')} ${techCost(me(), id)}`);
    const label = st === 'owned' ? t('research.ownedAria') : t('research.goldAria', { n: techCost(me(), id) });
    return `<button class="tech-node ${st} tier${tech.tier}${id === techFocus ? ' focus' : ''}" data-tech="${id}" aria-label="${techName(id)}, ${t('research.state.' + st)}, ${label}">${icon(tech.icon)}<b>${techName(id)}</b><small>${tail}</small></button>`;
  }).join('')}</div>`).join('');
  document.querySelectorAll('.tech-node').forEach(b => { b.onclick = () => { techFocus = b.dataset.tech; renderResearch(); }; });

  const tech = TECHS[techFocus], st = techState(me(), techFocus), cost = techCost(me(), techFocus);
  const need = techReqs(techFocus).length ? t('research.needs', { list: techReqs(techFocus).map(r => techName(r)).join(t('research.and')) }) : '';
  let action = '';
  if (st === 'available') {
    action = `<button class="btn btn-primary" id="btn-do-research" ${player.gold < cost ? 'disabled' : ''}>${icon('research')}${t('research.do', { cost })}</button>`;
  } else if (st === 'owned') {
    action = `<span class="sel-status ready">${t('research.done')}</span>`;
  }
  document.getElementById('tech-detail').innerHTML = `<h3>${icon(tech.icon)}${techName(techFocus)} <span class="chip">${t('research.tier', { n: tech.tier })}</span></h3>
    <p>${need}${t('research.unlocks', { list: techUnlocks(techFocus) })}${player.faction.id === 'azure' ? t('research.azure') : ''}</p>${action}`;
  const btn = document.getElementById('btn-do-research');
  if (btn) {
    btn.onclick = () => {
      if (!research(me(), techFocus)) return;
      showToast(t('toast.researched', { name: techName(techFocus) }), 'research');
      updateHUD();
      renderSelectionPanel();
      saveGame();
      renderResearch();
    };
  }
}

// Gold dot on the Research button when something is affordable
function updateResearchDot() {
  const dot = document.getElementById('research-dot');
  if (!dot || !state.players.length) return;
  dot.hidden = !Object.keys(TECHS).some(id => techState(me(), id) === 'available' && techCost(me(), id) <= state.players[me()].gold);
}

document.getElementById('btn-research').onclick = () => openResearch();
document.getElementById('btn-research-close').onclick = closeResearch;
