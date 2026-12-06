// ==========================================
// 8c. CONTEXTUAL TIPS (one-time hints the first time something new shows up)
// ==========================================
// Each tip shows once per device (prefs.tipsSeen), never during the tutorial,
// a pass-and-play handoff or a rival's turn, and only one at a time. Tips can
// be turned off in Settings; replaying the tutorial brings them back.
const mineNow = () => state.units.filter(u => u.owner === me());
const TIPS = [
  { id: 'isles', icon: 'anchor', title: 'Shattered Isles',
    text: 'Every realm starts on its own island. Research Seafaring (after Forestry) to build a harbour on water next to your land. Units that step onto it board boats.',
    when: () => state.mapMode === 'archipelago' },
  { id: 'hotseat', icon: 'crown', title: 'Pass-and-play',
    text: 'After End Turn the map is covered until the next player taps Ready. Each player only sees what their own realm has explored.',
    when: () => hotseat() },
  { id: 'fog', icon: 'eye', title: 'Fog of war',
    text: 'You see 2 tiles around your units and cities, 3 from a mountain. Dimmed land is remembered, not watched: enemy units there stay hidden.',
    when: () => state.turn >= 2 },
  { id: 'enemy', icon: 'target', title: 'Enemy in sight',
    text: 'A rival unit is in view. Select one of your units: enemies it can attack are outlined in red, and the units list shows the damage each attack would deal.',
    when: () => state.units.some(u => u.owner !== me() && canSee(me(), u.x, u.y)) },
  { id: 'seafaring', icon: 'anchor', title: 'Seafaring',
    text: 'Select a water tile next to your land and tap Build Harbour. Cities near a harbour can launch Warships there.',
    when: () => hasTech(me(), 'seafaring') },
  { id: 'boat', icon: 'anchor', title: 'All aboard',
    text: 'A unit at sea fights as a boat: attack 1, defence 1, 3 moves. Step onto land to go ashore with its own stats back; it cannot attack on the turn it lands.',
    when: () => mineNow().some(u => afloat(u) && !hasSkill(u, 'naval')) },
  { id: 'warship', icon: 'warship', title: 'Warships',
    text: 'Warships stay on water and shoot 2 tiles. Use them to hit the coast and sink boats before they land.',
    when: () => mineNow().some(u => hasSkill(u, 'naval')) },
  { id: 'catapult', icon: 'catapult', title: 'Catapults',
    text: 'A catapult shoots 3 tiles, but only at targets your realm can see, and it is weak up close. Keep a fighter next to it as guard and spotter.',
    when: () => mineNow().some(u => hasSkill(u, 'siege')) },
  { id: 'spearman', icon: 'spearman', title: 'Spearmen',
    text: 'Spearmen deal 50% more damage to Riders, Knights and Dragons, also when they strike back. Put them in front of cavalry.',
    when: () => mineNow().some(u => u.type === 'spearman') },
  { id: 'swordsman', icon: 'swordsman', title: 'Swordsmen',
    text: 'Swordsmen are solid all-rounders with a shield. Watch out for enemy Axemen: they split shields.',
    when: () => mineNow().some(u => u.type === 'swordsman') },
  { id: 'axeman', icon: 'axeman', title: 'Axemen',
    text: 'Axemen deal 50% more damage to shield units (Spartans, Swordsmen) and ignore the shield wall, but their own armour is thin.',
    when: () => mineNow().some(u => u.type === 'axeman') },
  { id: 'cityruin', icon: 'castle', title: 'Ruined city',
    text: 'You found a ruined city. Move a unit onto it; next turn pay ' + CITY_RUIN_COST + ' gold to revive it as a level ' + CITY_RUIN_LEVEL + ' city of your realm. Rivals want them too.',
    when: () => mineNow().some(u => [-2, -1, 0, 1, 2].some(dy => [-2, -1, 0, 1, 2].some(dx => inBounds(u.x + dx, u.y + dy) && state.map[u.y + dy][u.x + dx].cityRuin))) },
  { id: 'crown', icon: 'crown', title: 'The Crown Stone',
    text: `Dominion: from turn ${DOMINION.opens}, keep your units on the gold-marked crown ground, with no rival units on it, for ${DOMINION.rounds} rounds in a row to win. The top bar shows who holds it.`,
    when: () => !!state.crown },
  { id: 'battlefield', icon: 'flag', title: 'Battlefield',
    text: 'Brown mud is a battlefield. When a fight involves a unit on it, every unit standing on that patch becomes a Veteran (+5 max HP, fully healed), enemies too. Bring more of your own.',
    when: () => mineNow().some(u => [-2, -1, 0, 1, 2].some(dy => [-2, -1, 0, 1, 2].some(dx => inBounds(u.x + dx, u.y + dy) && state.map[u.y + dy][u.x + dx].battlefield))) },
  { id: 'spartan', icon: 'spartan', title: 'Spartans',
    text: 'Spartans are the toughest soldiers after the Dragon. Line them up side by side: each neighbour adds +1 defence (up to +2).',
    when: () => mineNow().some(u => u.type === 'spartan') },
  { id: 'dragon', icon: 'dragon', title: 'Dragon',
    text: 'Your Dragon is the strongest unit in the realm and costs a fortune. Only one can live at a time, so keep it out of reach of Spearmen and Archers.',
    when: () => mineNow().some(u => u.type === 'dragon') },
  { id: 'berserker', icon: 'berserker', title: 'Berserkers',
    text: 'Berserkers hit hardest of all foot soldiers and stay at full strength when wounded, but they defend poorly. Strike first.',
    when: () => mineNow().some(u => u.type === 'berserker') },
  { id: 'cap', icon: 'warrior', title: 'Army at its limit',
    text: 'Each city supports its level + 1 units. Grow your cities or found new ones to train more.',
    when: () => state.cities.some(c => c.owner === me()) && mineNow().length >= unitCap(me()) }
];
let currentTip = null;

function tipsTick() {
  if (currentTip || !prefs.tips || !state.map.length || state.gameOver || state.handoff) return;
  if (typeof tutorialStep !== 'undefined' && tutorialStep >= 0) return;
  if (!isHuman(me())) return;
  const seen = prefs.tipsSeen || [];
  const tip = TIPS.find(t => !seen.includes(t.id) && t.when());
  if (tip) showTip(tip);
}

function showTip(tip) {
  currentTip = tip;
  prefs.tipsSeen = [...(prefs.tipsSeen || []), tip.id];
  savePrefs();
  document.getElementById('tip-icon').innerHTML = icon(tip.icon);
  document.getElementById('tip-title').textContent = t('tip.' + tip.id + '.title');
  document.getElementById('tip-text').textContent = t('tip.' + tip.id + '.text', { cost: typeof CITY_RUIN_COST !== 'undefined' ? CITY_RUIN_COST : 5, level: typeof CITY_RUIN_LEVEL !== 'undefined' ? CITY_RUIN_LEVEL : 3, opens: typeof DOMINION !== 'undefined' ? DOMINION.opens : 10, rounds: typeof DOMINION !== 'undefined' ? DOMINION.rounds : 6 });
  const card = document.getElementById('tip-card');
  card.hidden = false;
  // Toasts move below the card while it is open, so neither hides the other
  document.body.style.setProperty('--tip-h', card.offsetHeight + 8 + 'px');
  document.body.classList.add('tip-open');
}

function hideTip() {
  currentTip = null;
  document.getElementById('tip-card').hidden = true;
  document.body.classList.remove('tip-open');
}

document.getElementById('btn-tip-ok').onclick = () => { hideTip(); tipsTick(); };
document.getElementById('btn-tip-off').onclick = () => { hideTip(); prefs.tips = false; savePrefs(); };
