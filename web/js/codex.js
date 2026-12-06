// ==========================================
// 8c. CODEX (in-game reference for units, research and rules)
// ==========================================
function codexHTML() {
  const units = Object.keys(UNIT_TYPES).map(k => {
    const u = UNIT_TYPES[k], tech = unitTech(k);
    return `<div class="codex-row"><span class="sel-badge">${icon(UNIT_ICON[k])}</span><div>
      <b>${unitName(k)}</b> <span class="chip">${icon('gold')}${u.cost}</span>${tech ? ` <span class="chip">${icon('research')}${techName(tech)}</span>` : ''}${u.minLevel ? ` <span class="chip">${icon('castle')}${t('codex.cityLevel', { n: u.minLevel })}</span>` : ''}
      <div class="codex-stats">${icon('heart')}${u.maxHp} ${icon('warrior')}${u.atk} ${icon('shield')}${u.def} ${icon('endTurn')}${u.move} ${icon('range')}${u.range}</div>
      <p>${t('unit.' + k + '.note')}</p></div></div>`;
  }).join('');
  const techs = TECH_BRANCHES.map(col => col.map(id => {
    const after = techReqs(id).length ? t('codex.after', { list: techReqs(id).map(r => techName(r)).join(t('codex.and')) }) : '';
    const req = after ? `, ${after}` : '';
    return `<li>${icon(TECHS[id].icon)}<b>${techName(id)}</b> (${t('codex.tier', { n: TECHS[id].tier })}${req}): ${techUnlocks(id)}</li>`;
  }).join('')).join('');
  const rewards = Object.keys(CITY_REWARDS).map(l => `<li>${icon('star')}<b>${l === '5' ? t('codex.rewardLevelPlus', { n: l }) : t('codex.rewardLevel', { n: l })}:</b> ${CITY_REWARDS[l].map(r => `${t('reward.' + r.id + '.name')} (${t('reward.' + r.id + '.text')})`).join(t('codex.or'))}</li>`).join('');
  const realms = FACTIONS.map(f => `<div class="codex-row"><span class="sel-badge" style="color:${f.dark};background:${f.color}">${icon(f.crest || UNIT_ICON[f.startUnit])}</span><div>
      <b>${f.name}</b> <span class="chip">${icon(UNIT_ICON[f.startUnit])}${unitName(f.startUnit)}</span> <span class="chip">${icon('research')}${techName(START_TECH[f.id])}</span>
      <p>${perkText(f.id)}.</p><p>${t('codex.asRival', { text: t('ai.' + f.id) })}</p></div></div>`).join('');
  const rules = ['village','gold','terrain','ruins','cityRuin','ridge','battlefield','veteran','heal','fog','siege','sea','fish','isles','tips','cap','hotseat','list','modes','dominion'];
  const ruleVars = {
    cityRuin: { cost: typeof CITY_RUIN_COST !== 'undefined' ? CITY_RUIN_COST : 5, level: typeof CITY_RUIN_LEVEL !== 'undefined' ? CITY_RUIN_LEVEL : 3 },
    battlefield: { hp: typeof VETERAN_HP !== 'undefined' ? VETERAN_HP : 5 },
    veteran: { kills: typeof VETERAN_KILLS !== 'undefined' ? VETERAN_KILLS : 3, hp: typeof VETERAN_HP !== 'undefined' ? VETERAN_HP : 5 },
    modes: { n: typeof CHRONICLE_TURNS !== 'undefined' ? CHRONICLE_TURNS : 30 },
    dominion: { opens: typeof DOMINION !== 'undefined' ? DOMINION.opens : 10, rounds: typeof DOMINION !== 'undefined' ? DOMINION.rounds : 6 }
  };
  const ruleIcons = { village: 'village', gold: 'gold', terrain: 'mountain', ruins: 'ruins', cityRuin: 'castle', ridge: 'mountain', battlefield: 'flag', veteran: 'star', heal: 'heart', fog: 'eye', siege: 'castle', sea: 'anchor', fish: 'fish', isles: 'map', tips: 'star', cap: 'castle', hotseat: 'flag', list: 'menu', modes: 'crown', dominion: 'crown' };
  const ruleList = rules.map(id => `<li>${icon(ruleIcons[id])}${t('codex.rule.' + id, ruleVars[id] || {})}</li>`).join('');
  return `<h4>${t('codex.realms')}</h4>${realms}
    <h4>${t('codex.units')}</h4>${units}
    <h4>${t('codex.research')}</h4><ul class="codex-list">${techs}</ul><p class="codex-note">${t('codex.techCost')}</p>
    <h4>${t('codex.rewards')}</h4><ul class="codex-list">${rewards}</ul>
    <h4>${t('codex.rules')}</h4><ul class="codex-list">${ruleList}</ul>`;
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
