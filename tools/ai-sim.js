// AI-vs-AI simulations: every realm is played by the AI, with a chosen level
// each, on seeded random maps. Measures whether the smarter tactics actually win.
// Run: node tools/ai-sim.js [games]   -> prints a table, writes docs/ai-sim.json
// (tools/ai-sim-report.js turns the JSON into a picture)
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');

const CHROME = process.env.CHROME_PATH || ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => fs.existsSync(p));
const GAMES = Number(process.argv[2]) || 24;
const TURNS = 60;

// Each experiment lists the level of every seat. Seats rotate between games so
// no level keeps a lucky start position or faction.
const EXPERIMENTS = process.env.AI_SIM_SEATS ? [{ name: 'Custom', seats: process.env.AI_SIM_SEATS.split(','), maps: process.env.AI_SIM_MAPS ? process.env.AI_SIM_MAPS.split(',') : undefined, mode: process.env.AI_SIM_MODE, realms: !!process.env.AI_SIM_REALMS }] : [
  { name: 'Smart vs classic tactics (same economy)', seats: ['smart', 'classic', 'smart', 'classic'] },
  { name: 'Easy vs Normal vs Hard', seats: ['easy', 'normal', 'hard', 'normal'] },
  { name: 'Easy vs Normal vs Hard vs Extreme', seats: ['easy', 'normal', 'hard', 'extreme'] },
  { name: 'Extreme vs Hard', seats: ['extreme', 'hard', 'extreme', 'hard'] },
  { name: 'Shattered Isles: Normal vs Hard at sea', seats: ['normal', 'hard', 'normal', 'hard'], maps: ['archipelago'] },
  { name: 'All ten realms, Normal AI, random maps', seats: ['normal', 'normal', 'normal', 'normal'], maps: ['sw_mountains', 'continental', 'archipelago'], realms: true },
  { name: 'Premium premade worlds, all realms, Normal AI', seats: ['normal', 'normal', 'normal', 'normal'], maps: ['crown', 'rivers', 'inland', 'frontier'], realms: true },
  { name: 'Ten realms in one game, Normal AI', seats: Array(10).fill('normal'), maps: ['continental', 'sw_mountains', 'archipelago'], realms: true },
  { name: 'Great Wall, six realms, Normal AI', seats: ['normal', 'normal', 'normal', 'normal', 'normal', 'normal'], maps: ['greatwall'], realms: true }
];

async function run() {
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('file://' + path.resolve(__dirname, '../web/index.html'));
  if (process.env.AI_SIM_VARIANTS) await page.evaluate(v => { window.__variants = v; }, process.env.AI_SIM_VARIANTS.split('|').map(s => { const i = s.indexOf(':'); return [s.slice(0, i), JSON.parse(s.slice(i + 1))]; }));
  const results = [];
  // AI_SIM_EXP=regex runs only the experiments whose name matches
  for (const exp of EXPERIMENTS.filter(e => !process.env.AI_SIM_EXP || new RegExp(process.env.AI_SIM_EXP, 'i').test(e.name))) {
    const r = await page.evaluate(([exp, GAMES, TURNS]) => {
      // Two test-only levels with Normal's economy: tactics on vs off
      DIFFICULTY.classic = { ...DIFFICULTY.normal, label: 'Classic', defend: false, focus: false, retreat: false, plan: false, gather: false, escort: false };
      DIFFICULTY.smart = { ...DIFFICULTY.normal, label: 'Smart', defend: true, focus: true, retreat: false, plan: true, gather: true, escort: true };
      // Ablations: one tactic on its own
      ['defend', 'focus', 'retreat', 'plan', 'gather', 'escort'].forEach(k => { DIFFICULTY['only_' + k] = { ...DIFFICULTY.classic, label: k, [k]: true }; });
      // Ablations: smart with one tactic switched off
      ['defend', 'focus', 'retreat', 'plan', 'gather', 'escort'].forEach(k => { DIFFICULTY['no_' + k] = { ...DIFFICULTY.smart, label: 'no ' + k, [k]: false }; });
      // Tuning variants (AI_SIM_VARIANTS='name:{"key":value}|...'), based on smart
      (window.__variants || []).forEach(([k, v]) => { DIFFICULTY[k] = { ...DIFFICULTY.smart, label: k, ...v }; });
      window.requestRender = () => {}; window.saveGame = () => {};
      const stats = {};
      exp.seats.forEach(l => { stats[l] = stats[l] || { seats: 0, wins: 0, survived: 0, cities: 0, kills: 0, lost: 0, techs: 0 }; });
      let turnsTotal = 0;
      const ends = { conquest: 0, crown: 0, limit: 0 };
      const realms = {}, units = {};
      const unitRow = t => (units[t] = units[t] || { trained: 0, kills: 0, lost: 0 });
      const wall = { games: 0, across: 0, crossers: 0 };
      let mudPromotions = 0;
      const naval = { harbours: 0, boardings: 0, warships: 0, landings: 0, returns: 0, atSea: 0, seafaring: 0 };
      // Mixed levels play paired games: each world (seed, map, realms) is played once
      // in every seat rotation, so no level is tied to a map, realm or start. (Rotating
      // with g alone lined level seats up with g % 2 maps and g % 10 realms: in v0.7.0
      // that made 'classic' beat 'smart' 60/40 with no tactic involved.)
      const paired = new Set(exp.seats).size > 1, n = exp.seats.length;
      for (let g = 0; g < GAMES; g++) {
        const world = paired ? Math.floor(g / n) : g, rot = paired ? g % n : g;
        let seed = 1000 + world * 7919;
        Math.random = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
        const maps = exp.maps || ['sw_mountains', 'continental'];
        selectedMapMode = maps[world % maps.length];
        selectedFactionId = FACTIONS[world % FACTIONS.length].id;
        Object.assign(setupSettings, { difficulty: 'normal', mode: exp.mode || 'domination', opponents: exp.seats.length - 1, size: 'm', humans: 1 });
        initGame();
        state.simulation = true;
        const level = pid => exp.seats[(pid + rot) % n];
        state.players.forEach(p => { p.ai = level(p.id); p.provoked = true; });
        const kills = {}, spawned = {};
        const ck = creditKill, su = spawnUnit;
        const typeSpawned = {}, firstTurn = {};
        window.creditKill = u => { if (u) { kills[u.owner] = (kills[u.owner] || 0) + 1; unitRow(u.type).kills++; } ck(u); };
        window.spawnUnit = (o, ...a) => { spawned[o] = (spawned[o] || 0) + 1; typeSpawned[a[0]] = (typeSpawned[a[0]] || 0) + 1; if (!(a[0] in firstTurn)) firstTurn[a[0]] = state.turn; unitRow(a[0]).trained++; if (a[0] === 'warship') naval.warships++; su(o, ...a); };
        const bc = battlefieldClash;
        window.battlefieldClash = tiles => { const p = bc(tiles); mudPromotions += p.length; return p; };
        const em = embark, de = disembark;
        const shore = u => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (inBounds(u.x + dx, u.y + dy) && !isWater(u.x + dx, u.y + dy)) return landmass(u.x + dx, u.y + dy); return -1; };
        window.embark = u => { naval.boardings++; u.simFrom = shore(u); em(u); };
        window.disembark = u => { if (landmass(u.x, u.y) !== u.simFrom) naval.landings++; else naval.returns++; de(u); };
        state.units.forEach(u => { spawned[u.owner] = (spawned[u.owner] || 0) + 1; typeSpawned[u.type] = (typeSpawned[u.type] || 0) + 1; unitRow(u.type).trained++; });
        const side = {}; state.cities.forEach(c => { side[c.owner] = c.x < state.gridSize / 2; });
        let t = 0;
        for (; t < TURNS; t++) {
          state.players.forEach(p => { if (p.alive) runAITurn(p.id); });
          eliminateRealms();
          if (state.players.filter(p => p.alive).length <= 1) break;
          finishRound();
          if (state.crown && state.crown.winner != null) break;
        }
        window.creditKill = ck; window.battlefieldClash = bc; window.spawnUnit = su; window.embark = em; window.disembark = de;
        naval.harbours += state.map.flat().filter(t => t.harbour).length;
        naval.atSea += state.units.filter(u => u.land).length;
        naval.seafaring += state.players.filter(p => p.techs.includes('seafaring')).length;
        turnsTotal += t;
        if (mapHasRidge()) {
          // Cities and units a realm holds on the far side of the wall at the end
          wall.games++;
          wall.across += state.cities.filter(c => (c.x < state.gridSize / 2) !== side[c.owner]).length;
          wall.crossers += state.units.filter(u => (u.x < state.gridSize / 2) !== side[u.owner]).length;
        }
        const alive = state.players.filter(p => p.alive);
        const crownWin = state.crown && state.crown.winner != null ? state.players[state.crown.winner] : null;
        const winner = crownWin || (alive.length === 1 ? alive[0] : alive.reduce((a, b) => (realmScore(b.id) > realmScore(a.id) ? b : a)));
        ends[crownWin ? 'crown' : alive.length === 1 ? 'conquest' : 'limit']++;
        Object.keys(typeSpawned).forEach(t => { unitRow(t).lost += typeSpawned[t] - state.units.filter(u => u.type === t).length; });
        // First turn each unit type was trained in this game (starting units excluded)
        Object.entries(firstTurn).forEach(([t, turn]) => { const u = unitRow(t); u.firstSum = (u.firstSum || 0) + turn; u.firstGames = (u.firstGames || 0) + 1; if (turn <= 20) u.byTurn20 = (u.byTurn20 || 0) + 1; });
        state.players.forEach(p => {
          const rs = realms[p.faction.id] = realms[p.faction.id] || { seats: 0, wins: 0, survived: 0, cities: 0 };
          rs.seats++; if (p === winner) rs.wins++; if (p.alive) rs.survived++; rs.cities += state.cities.filter(c => c.owner === p.id).length;
          const s = stats[level(p.id)];
          s.seats++;
          if (p === winner) s.wins++;
          if (p.alive) s.survived++;
          s.cities += state.cities.filter(c => c.owner === p.id).length;
          s.kills += kills[p.id] || 0;
          s.lost += (spawned[p.id] || 0) - state.units.filter(u => u.owner === p.id).length;
          s.techs += p.techs.length;
        });
      }
      return { name: exp.name, games: GAMES, avgTurns: +(turnsTotal / GAMES).toFixed(1), stats, naval, wall, mudPromotions, realms, units, ends, seatsPerGame: exp.seats.length };
    }, [exp, GAMES, TURNS]);
    results.push(r);
    console.log(`\n${r.name}  (${r.games} games, ${TURNS}-turn limit, avg ${r.avgTurns} turns)`);
    console.log('level          wins%  survive%  cities  kills  lost  K/L   techs   (per seat; wins% = share of games won)');
    for (const [l, s] of Object.entries(r.stats)) {
      const per = n => (n / s.seats).toFixed(1);
      s.winShare = Math.round(100 * s.wins / r.games);
      console.log(`${l.padEnd(13)} ${String(s.winShare).padStart(5)}  ${String(Math.round(100 * s.survived / s.seats)).padStart(7)}  ${per(s.cities).padStart(6)}  ${per(s.kills).padStart(5)}  ${per(s.lost).padStart(4)}  ${(s.kills / Math.max(1, s.lost)).toFixed(2)}  ${per(s.techs).padStart(5)}`);
    }
    const g = n => (n / r.games).toFixed(1);
    if (exp.realms) {
      // Fair share with 4 realms per game is 25%
      console.log('realm               seats  wins%  survive%  cities   (wins% = share of the games it played that it won; fair = ' + Math.round(100 / r.seatsPerGame) + '%)');
      Object.entries(r.realms).sort((a, b) => b[1].wins / b[1].seats - a[1].wins / a[1].seats).forEach(([id, s]) => {
        s.winRate = Math.round(100 * s.wins / s.seats);
        console.log(`${id.padEnd(18)} ${String(s.seats).padStart(6)}  ${String(s.winRate).padStart(5)}  ${String(Math.round(100 * s.survived / s.seats)).padStart(7)}  ${(s.cities / s.seats).toFixed(1).padStart(6)}`);
      });
    }
    console.log('units: ' + Object.entries(r.units).sort((a, b) => b[1].trained - a[1].trained).map(([t, u]) => `${t} ${(u.trained / r.games).toFixed(1)}/game K/L ${(u.kills / Math.max(1, u.lost)).toFixed(2)}`).join(', '));
    console.log('first trained: ' + ['dragon', 'spartan', 'knight', 'berserker'].filter(t => r.units[t] && r.units[t].firstGames).map(t => { const u = r.units[t]; return `${t} turn ${(u.firstSum / u.firstGames).toFixed(1)} (in ${Math.round(100 * u.firstGames / r.games)}% of games, by turn 20 in ${Math.round(100 * (u.byTurn20 || 0) / r.games)}%)`; }).join(', '));
    console.log(`battlefield promotions per game: ${(r.mudPromotions / r.games).toFixed(1)}`);
    console.log(`game ends: conquest ${Math.round(100 * r.ends.conquest / r.games)}%, crown ${Math.round(100 * r.ends.crown / r.games)}%, turn limit ${Math.round(100 * r.ends.limit / r.games)}%`);
    if (r.wall.games) console.log(`great wall per game: cities held across the wall ${(r.wall.across / r.wall.games).toFixed(1)}, units across ${(r.wall.crossers / r.wall.games).toFixed(1)}`);
    console.log(`naval per game: realms with Seafaring ${g(r.naval.seafaring)}, harbours ${g(r.naval.harbours)}, boardings ${g(r.naval.boardings)}, landings abroad ${g(r.naval.landings)}, back home ${g(r.naval.returns)}, still at sea ${g(r.naval.atSea)}, sunk ${g(r.naval.boardings - r.naval.landings - r.naval.returns - r.naval.atSea)}, warships ${g(r.naval.warships)}`);
  }
  await browser.close();
  if (errors.length) { console.error('page errors:', errors); process.exit(1); }
  const out = process.env.AI_SIM_OUT || path.join(__dirname, '../docs/ai-sim.json');
  fs.writeFileSync(out, JSON.stringify({ date: new Date().toISOString(), turns: TURNS, results }, null, 2) + '\n');
}
run().catch(e => { console.error(e); process.exit(1); });
