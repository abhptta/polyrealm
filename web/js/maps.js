'use strict';
/* exported PREMADE_MAPS, applyPremadeMap, premadeSpawns, boardSize, maxRivals */

// Premium premade worlds: fixed, hand-designed boards.
// Legend: . plains  f forest  m mountain  g gold mountain  ~ water  F fish
//         v village  r ancient ruins  c ruined city  b battlefield (mud)  W impassable ridge  1-6 capital sites (plains)
// Sites are ordered so that the first two face each other, then the next two;
// a game with k realms uses sites 1..k.
const PREMADE_MAPS = {
  crown: {
    name: 'Crown of Peaks',
    icon: 'crown',
    desc: 'A ring of peaks guards a golden valley of ruins. Four passes lead in; whoever holds the crown holds the gold.',
    rows: [
      '....f..f......f.....f...',
      '.f....v....5...f.v.....f',
      'f.ff....ff.....v....f...',
      '..1.......f......f...3.f',
      '.f..fff....f.ff..f..f...',
      '.......f.gm..gm.....ff..',
      'f.f.....ggg..mgm.......f',
      '..f....mg....g.mg......f',
      '.vf...mm...fg..fgm....v.',
      '.....mmg..v.gg...mm.....',
      'f....mg.g.bbb.rg.mg.....',
      '.f.......bbrbff.c.f.....',
      '.....ffc..bbrf.f....f..f',
      'f....mg..r..g....gmf...f',
      '...f.mmf.f...vg..mmf....',
      'fvf..fgg..gg....mgff..vf',
      '.f.....mm....g.gm..ff...',
      'f.....ffmmgf.mmm........',
      'f..f....fgm..mm.........',
      '.f.f...f..............ff',
      'ff4..................2..',
      '.......fvf..f...........',
      'f...f.v...f.6..f.v......',
      '..f.......f..f..f...f...'
    ]
  },
  rivers: {
    name: 'Twin Rivers',
    icon: 'water',
    desc: 'Two rivers split the land into three bands. Fight over the fords, or cross by sea and fish the banks.',
    rows: [
      '......f...f..f...f....mf',
      'mmf.f....fffg....ff....m',
      'm...1...v........f.3....',
      '.......f.ff......v....m.',
      'f........f..5.f...f....m',
      'fm.f....~~~.F....f.....~',
      '..v....FF...F~......f.~~',
      '.f....F~.....~~f.....~~m',
      '~~..~~~......c~~~...~~f.',
      '.~~.~f..........F~~...fm',
      'mm..ff...b.b...f.f.f..mm',
      '........bbbbb..vff..f..m',
      'fg...rf..vbfr.f....rf.gm',
      'mm.f...f..f..f.......ffm',
      'm.~FF~.f.......ff~~~~.mm',
      '~~~..~~..cff.fff~~..~~mf',
      '......f.~..f..~........~',
      'mf..f...FF...~F.ff....f~',
      'm....ff..~~~~F...f...v..',
      '............f.........m.',
      '.....f.f...6f.....f...f.',
      'm.ff4f..f.fff.v....2..mm',
      'm.........ffg.ff..f.ff..',
      '....f..f....f......ff..m'
    ]
  },
  inland: {
    name: 'The Inland Sea',
    icon: 'fish',
    desc: 'Every realm shares one great lake. Islands hold ruins and gold; fleets decide the middle.',
    rows: [
      'mm...mf.mm.m..mfm.m.mf..m.',
      'm...ff....f..v..f........m',
      '..f.........5...f........f',
      'f......f.f.....f.v.......f',
      '.f..1fvf.....f.......3.f.m',
      'f......ffff~~~~....f.....m',
      'f.f...f...~~~~~~....f.....',
      '..f..f..f.F~~~~~.ff.......',
      '...v..~~~F~~~~~~~~FF...v..',
      '.....~~~~~~~~~~~~~~~~..f.f',
      '....~~~~Fg~~~~~~~~~~~~...f',
      '...b~~~~~~~~~~~~~~~~~~.f..',
      'm.bb~~~~~~~~r.~~~~~~~~c..m',
      '...bc~~~~~~~.mF~~~~~F....m',
      '......F~~~~~~F~~~~~Ff...f.',
      'f......F~~~~~~~~r~~ff...f.',
      '.f.f...F~~~~~~~~~~~f.f.f.m',
      'f.v....F~~~~~~~~~~F...v..m',
      '.......~~~~~~F~~~~~...f...',
      '.....f.~~F~~bb~~~F~....f..',
      '.....f.....fbf........f..f',
      '..f.4......ff......vf2...f',
      'mf.f...fv...f....f.......m',
      '.....ff......6.f.........f',
      'f...f.......v..ff...f..f.m',
      'mmfm.mff...f.mm...mmff.mmm'
    ]
  },
  frontier: {
    name: 'Frontier Wall',
    icon: 'flag',
    desc: 'A mountain wall splits open plains from wild woods. Three passes are the only roads across.',
    rows: [
      '....f......mm..fff.ff...',
      '.f..........mm...ff..ff.',
      '............mm....f.ff..',
      '.....v......mm.f.v.4f.f.',
      '...1........r...ff......',
      '............gmff...f.f.f',
      '........f..mm..f.....Ff.',
      '.....f....mm..fcff..F~.f',
      '.fff......mg..f.f.ff....',
      '........v.gm...f...f....',
      '...f.....fgm..f.vf..ffff',
      '..~f..5..fmmbbff.ff..ff.',
      '..~~.....bbrbb....6f..ff',
      '..f......fbmm.ff...ff..f',
      '.......f....mgf.f..f.f.f',
      '..fv....c...mm..f.fv.f.f',
      '............gg.f.f......',
      '..f.........mm..ff.f....',
      '.........f..gmf.ff.f.f.f',
      '......v.....r.ff.ff.2.f.',
      '.f..3...f.gm..f.ff...f.f',
      '..........gm..f.....fv.f',
      'ff........gm....fffff...',
      '..........mg....f.....ff'
    ]
  },
  greatwall: {
    name: 'Great Wall',
    icon: 'mountain',
    crown: [[10, 11], [11, 11], [12, 11], [13, 11]], // Dominion: the whole pass
    desc: 'A colossal mountain wall splits the world in two, three realms a side. One thin pass of battlefield mud is the only road across: every fight there makes veterans. No sea route, and even dragons cannot fly the peaks.',
    rows: [
      '..f...f..mWWWWm..f...f..',
      '.f..v....mWWWWm....v..f.',
      'f.......f.WWWW.f.......f',
      '...f.....mWWWWm.....f...',
      '.f.1...f..WWWW..f...2.f.',
      '.....f...mWWWWm...f.....',
      'f.v...g..mWWWWm..g...v.f',
      '..f..mm...WWWW...mm..f..',
      '.f...r..f.WWWW.f..r...f.',
      'f......c.mWWWWm.c......f',
      '..f.fg..bmWWWWmb..gf.f..',
      '.v..5..bb.bbbb.bb..6..v.',
      'f.v.f...bmWWWWmb...f.v.f',
      '..~~F..f.mWWWWm.f..F~~..',
      '.~F~~.....WWWW.....~~F~.',
      '..~~..v..mWWWWm..v..~~..',
      'f.....f...WWWW...f.....f',
      '.f..r..mg.WWWW.gm..r..f.',
      '...f...m..WWWW..m...f...',
      'f..3.....mWWWWm.....4..f',
      '.f....f...WWWW...f....f.',
      '..v..f..v.WWWW.v..f..v..',
      'f...f....mWWWWm....f...f',
      '.f....f..mWWWWm..f....f.'
    ]
  }
};

// Fixed size on every size setting; the size buttons just show it
Object.keys(PREMADE_MAPS).forEach(k => {
  const n = PREMADE_MAPS[k].rows.length;
  MAP_SIZES[k] = { s: n, m: n, l: n };
});

// Board side for a game: premade worlds are fixed; generated maps keep their
// size up to 6 realms and grow with sqrt(realms / 6) beyond that (capped at 48),
// so 10 realms get about the same land each as 6 do
function boardSize(mode, size, realms) {
  const base = (MAP_SIZES[mode] || MAP_SIZES.continental)[size] || 24;
  if (PREMADE_MAPS[mode] || realms <= 6) return base;
  return Math.min(48, Math.ceil(base * Math.sqrt(realms / 6)));
}

// Most rivals a map takes: premade worlds have six capital sites
const maxRivals = mode => (PREMADE_MAPS[mode] ? PREMADE_MAPS[mode].rows.join('').replace(/[^1-6]/g, '').length : FACTIONS.length) - 1;

// Build the terrain grid of a premade world into state.map
function applyPremadeMap(key) {
  const tmpl = PREMADE_MAPS[key];
  state.map = tmpl.rows.map((line, y) => [...line].map((ch, x) => ({
    x, y,
    terrain: ch === '~' || ch === 'F' ? TERRAIN.WATER : ch === 'f' ? TERRAIN.FOREST : ch === 'm' || ch === 'g' || ch === 'W' ? TERRAIN.MOUNTAIN : TERRAIN.PLAINS,
    ridge: ch === 'W' || undefined,
    hasGold: ch === 'g',
    hasVillage: ch === 'v',
    fish: ch === 'F' || undefined,
    ruins: ch === 'r' || undefined,
    cityRuin: ch === 'c' || undefined,
    battlefield: ch === 'b' || undefined,
    owner: null,
    explored: false
  })));
  state.map.flat().filter(t => t.cityRuin).forEach(nameCityRuin);
}

// Capital sites for this game: the first k sites, dealt out at random.
// Mordor takes the site farthest from water (it may never start by the sea).
function premadeSpawns(key, players) {
  const tmpl = PREMADE_MAPS[key];
  const sites = [];
  tmpl.rows.forEach((line, y) => [...line].forEach((ch, x) => { if (ch >= '1' && ch <= '6') sites[Number(ch) - 1] = { x, y }; }));
  const pick = shuffle(sites.slice(0, players.length));
  const mordor = players.findIndex(p => p.faction.id === 'mordor');
  if (mordor >= 0) {
    const dry = s => {
      let d = Infinity;
      tmpl.rows.forEach((line, y) => [...line].forEach((ch, x) => { if (ch === '~' || ch === 'F') d = Math.min(d, Math.max(Math.abs(x - s.x), Math.abs(y - s.y))); }));
      return d;
    };
    const best = pick.reduce((b, s, i) => (dry(s) > dry(pick[b]) ? i : b), 0);
    [pick[mordor], pick[best]] = [pick[best], pick[mordor]];
  }
  return pick;
}

// Setup cards for the premade worlds, after the generated ones
(function addPremadeCards() {
  const grid = typeof document !== 'undefined' && document.getElementById && document.getElementById('map-grid');
  if (!grid) return;
  Object.entries(PREMADE_MAPS).forEach(([key, m]) => {
    const card = document.createElement('div');
    card.className = 'map-card premade';
    card.dataset.map = key;
    card.innerHTML = `<div class="map-icon">${icon(m.icon)}</div><div><div class="map-title"><span data-i18n="map.${key}">${t('map.' + key)}</span> <span class="chip" data-chip="${key}"></span> <span class="chip chip-premium" data-i18n="map.premium">${t('map.premium')}</span></div><div class="map-sub" data-i18n="map.${key}.sub">${mapBlurb(key)}</div></div>`;
    grid.appendChild(card);
  });
})();
