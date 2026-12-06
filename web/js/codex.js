// ==========================================
// 8c. CODEX (in-game reference for units, research and rules)
// ==========================================
const UNIT_NOTES = {
  warrior: 'Cheap, sturdy foot soldier. Available from the start.',
  archer: 'Shoots 2 tiles away. Melee units can\'t hit back at that range.',
  rider: 'Moves 2 tiles. Good for grabbing villages early.',
  knight: 'Heavy cavalry: strong attack and 2 moves.',
  spartan: 'The strongest foot soldier and second only to the Dragon; needs Phalanx (after Bronzework and Smithing). Shield wall: +1 defence for each friendly unit next to it (up to +2). Shield bash shoves the target back a tile, so it can\'t strike back; if the tile behind is blocked, the target is pinned and takes +1 damage.',
  catapult: 'Siege engine: hurls stones 3 tiles away and deals 50% more damage to units holding a city. Fragile if enemies reach it.',
  spearman: 'Pike line: +50% damage against Riders, Knights and Dragons, both when it attacks and when it strikes back. Cheap; the answer to cavalry.',
  swordsman: 'Solid all-rounder with a shield: good attack and defence, no weak spot except Axemen.',
  axeman: 'Shield-breaker: +50% damage against shield units (Spartans, Swordsmen) and the Spartan shield wall does not help them. Thin armour.',
  berserker: 'All attack, little armour. Its blows stay full strength even when it is badly wounded, so it hits hard to the end. Keep it away from archers.',
  dragon: 'The strongest unit, for the late game: needs Dragonlore (after Chivalry, Siegecraft and Smithing) and a level 4 city. Flies over water, mountains and units. Fire breath hits 2 tiles away and scorches every enemy next to the target for half damage. Only one Dragon per realm at a time.'
};

function codexHTML() {
  const units = Object.keys(UNIT_TYPES).map(k => {
    const u = UNIT_TYPES[k], tech = unitTech(k);
    return `<div class="codex-row"><span class="sel-badge">${icon(UNIT_ICON[k])}</span><div>
      <b>${u.name}</b> <span class="chip">${icon('gold')}${u.cost}</span>${tech ? ` <span class="chip">${icon('research')}${TECHS[tech].name}</span>` : ''}${u.minLevel ? ` <span class="chip">${icon('castle')}City level ${u.minLevel}</span>` : ''}
      <div class="codex-stats">${icon('heart')}${u.maxHp} ${icon('warrior')}${u.atk} ${icon('shield')}${u.def} ${icon('endTurn')}${u.move} ${icon('range')}${u.range}</div>
      <p>${UNIT_NOTES[k] || ''}</p></div></div>`;
  }).join('');
  const techs = TECH_BRANCHES.map(col => col.map(id => `<li>${icon(TECHS[id].icon)}<b>${TECHS[id].name}</b> (tier ${TECHS[id].tier}${techReqs(id).length ? `, after ${techReqs(id).map(r => TECHS[r].name).join(' and ')}` : ''}): ${TECHS[id].unlocks}</li>`).join('')).join('');
  const rewards = Object.keys(CITY_REWARDS).map(l => `<li>${icon('star')}<b>Level ${l}${l === '5' ? '+' : ''}:</b> ${CITY_REWARDS[l].map(r => `${r.name} (${r.text})`).join(' or ')}</li>`).join('');
  const realms = FACTIONS.map(f => `<div class="codex-row"><span class="sel-badge" style="color:${f.dark};background:${f.color}">${icon(f.crest || UNIT_ICON[f.startUnit])}</span><div>
      <b>${f.name}</b> <span class="chip">${icon(UNIT_ICON[f.startUnit])}${UNIT_TYPES[f.startUnit].name}</span> <span class="chip">${icon('research')}${TECHS[START_TECH[f.id]].name}</span>
      <p>${f.bonus}.</p><p>As a rival: ${f.ai.text}</p></div></div>`).join('');
  return `<h4>Realms</h4>${realms}
    <h4>Units</h4>${units}
    <h4>Research</h4><ul class="codex-list">${techs}</ul><p class="codex-note">Cost = tier × cities + 3 gold. Azure Imperium pays 25% less.</p>
    <h4>City rewards</h4><ul class="codex-list">${rewards}</ul>
    <h4>Rules</h4><ul class="codex-list">
      <li>${icon('village')}Move onto a village, then found a city there next turn. Capture enemy cities the same way.</li>
      <li>${icon('gold')}Cities pay gold every turn (level + capital bonus + rewards). Harvesting grows the nearest city.</li>
      <li>${icon('mountain')}Mountains give +50% defence, forests +25% (+50% for Elves or with Forestry).</li>
      <li>${icon('ruins')}Ancient ruins: the first unit to step on them finds gold, a free tech, old maps or a new warrior.</li>
      <li>${icon('castle')}Ruined cities: broken walls and a toppled tower. A unit that starts its turn there can pay ${CITY_RUIN_COST} gold to revive it as a level ${CITY_RUIN_LEVEL} city of its realm. Ruins are there from the start; cities taken in war are captured, never razed.</li>
      <li>${icon('mountain')}Great Wall ridge: dark twin crags on the Great Wall map. No unit can enter them, and dragons cannot fly over; the single pass, all battlefield mud, is the only way between the halves (any fight on it makes every unit on the pass a Veteran), and its lakes are landlocked, so there is no sea route either.</li>
      <li>${icon('flag')}Battlefields: patches of brown mud, often between capitals. When a fight involves a unit standing on the mud, every unit on that patch, yours and the enemy's, becomes a Veteran (+${VETERAN_HP} max HP, fully healed) unless it already is one.</li>
      <li>${icon('star')}Veterans: a unit that destroys ${VETERAN_KILLS} enemies gains +${VETERAN_HP} max HP and heals fully.</li>
      <li>${icon('heart')}Units that rest a turn in your land heal 2 HP.</li>
      <li>${icon('eye')}Fog of war: you see 2 tiles around your units and cities (3 from a mountain, 3 for flyers). Dimmed land is remembered; enemies there stay hidden. Rivals play by the same rule. Ranged units only shoot what your realm can see.</li>
      <li>${icon('castle')}Siege: an enemy unit next to a city stops that city's gold until it leaves. Walls keep the gold coming.</li>
      <li>${icon('anchor')}Sea travel (Seafaring): build a harbour on water in your borders. A land unit that steps onto it boards a boat (attack 1, defence 1, 3 moves) and goes ashore with its own stats, but cannot attack the turn it lands. Warships launch at a harbour near a city.</li>
      <li>${icon('fish')}Fish: catch it with Seafaring (2 gold) to grow the nearest city.</li>
      <li>${icon('map')}Shattered Isles: every realm starts on its own island, so Seafaring is the way to reach rivals (Dragons fly).</li>
      <li>${icon('star')}Tips: a short card explains each new thing the first time you meet it. Turn them off in Settings; Replay tutorial brings them back.</li>
      <li>${icon('castle')}Army size: each city supports its level + 1 units. Grow cities to train more; gifts from ruins and rewards may go over.</li>
      <li>${icon('flag')}Pass-and-play: choose 2 or 3 players in setup. A cover screen hides the board until the next player taps Start my turn.</li>
      <li>${icon('menu')}Menu, then Units and cities list: every unit, city, move and attack as a button, for VoiceOver or one-handed play.</li>
      <li>${icon('crown')}Conquest: last realm standing wins. Chronicle: highest score after ${CHRONICLE_TURNS} turns.</li>
      <li>${icon('crown')}Dominion: a gold Crown Stone stands in the middle of the world (on the Great Wall, the whole pass is crown ground). From turn ${DOMINION.opens}, a realm whose units alone stand on the crown ground at the end of ${DOMINION.rounds} rounds in a row wins. Any rival unit on it stops the count. Taking every city still wins too.</li></ul>`;
}

function openCodex() {
  document.getElementById('codex-body').innerHTML = codexHTML();
  document.getElementById('codex-screen').style.display = 'flex';
}
document.getElementById('btn-codex-close').onclick = () => { document.getElementById('codex-screen').style.display = 'none'; };

// ---- Settings ----
function renderSettings() {
  document.getElementById('set-colorblind').setAttribute('aria-checked', String(!!prefs.colorblind));
  document.getElementById('set-sound').setAttribute('aria-checked', String(!!prefs.sound));
  document.getElementById('set-tips').setAttribute('aria-checked', String(!!prefs.tips));
  const vol = document.getElementById('set-volume');
  vol.value = Math.round(prefs.volume * 100);
  vol.disabled = !prefs.sound;
  document.querySelectorAll('#textscale-seg .seg-btn').forEach(b => {
    const on = Number(b.dataset.ts) === Number(prefs.textScale);
    b.classList.toggle('selected', on);
    b.setAttribute('aria-checked', String(on));
  });
}
function openSettings() { renderSettings(); document.getElementById('settings-screen').style.display = 'flex'; }
function changePrefs(change) {
  Object.assign(prefs, change);
  savePrefs();
  applyPrefs();
  renderSettings();
  if (state.map.length) { updateHUD(); renderSelectionPanel(); }
  requestRender();
}
document.getElementById('set-colorblind').onclick = () => changePrefs({ colorblind: !prefs.colorblind });
document.getElementById('set-sound').onclick = () => { changePrefs({ sound: !prefs.sound }); setVolume(); sfx('tap'); };
document.getElementById('set-tips').onclick = () => { changePrefs({ tips: !prefs.tips }); if (!prefs.tips) hideTip(); };
document.getElementById('set-volume').oninput = e => { prefs.volume = Number(e.target.value) / 100; setVolume(); };
document.getElementById('set-volume').onchange = () => { savePrefs(); sfx('tap'); };
document.querySelectorAll('#textscale-seg .seg-btn').forEach(b => { b.onclick = () => changePrefs({ textScale: Number(b.dataset.ts) }); });
document.getElementById('btn-settings-close').onclick = () => { document.getElementById('settings-screen').style.display = 'none'; };
