'use strict';
/* exported newStats, statBump, recordScores, goalText, renderEndStats */
// ==========================================
// 9c. GAME STATS (end-of-game screen, goal line)
// ==========================================
// Per realm: kills, losses, units trained, cities captured, ruins revived and
// battlefield promotions, plus every realm's score at the end of each round.
// Kept in state.stats and in the save.
const STAT_KEYS = ['kills', 'lost', 'trained', 'captured', 'revived', 'promoted'];

function newStats(n) {
  return { players: Array.from({ length: n }, () => Object.fromEntries(STAT_KEYS.map(k => [k, 0]))), history: [], out: {} };
}

function statBump(pid, key, n = 1) {
  const s = state.stats && state.stats.players && state.stats.players[pid];
  if (s) s[key] = (s[key] || 0) + n;
}

// One row per finished round: every realm's score (0 once eliminated)
function recordScores() {
  if (!state.stats) return;
  state.stats.history.push(state.players.map(p => (p.alive ? realmScore(p.id) : 0)));
  state.players.forEach(p => { if (!p.alive && state.stats.out[p.id] == null) state.stats.out[p.id] = state.turn; });
}

// What wins this game, and how far along the player is
function goalText() {
  const rivals = state.players.filter(p => p.alive && p.id !== me()).length;
  if (state.settings.mode === 'chronicle') {
    const order = state.players.filter(p => p.alive).sort((a, b) => realmScore(b.id) - realmScore(a.id));
    const rank = order.findIndex(p => p.id === me()) + 1;
    return t('goal.chronicle', { max: CHRONICLE_TURNS, turn: Math.min(state.turn, CHRONICLE_TURNS), rank: rank || order.length + 1, of: order.length });
  }
  if (state.settings.mode === 'dominion') {
    return t('goal.dominion', { opens: DOMINION.opens, rounds: DOMINION.rounds, crown: crownText() });
  }
  return rivals === 1 ? t('goal.conquestOne') : t('goal.conquest', { n: rivals, s: 's' });
}

// The end screen: score breakdown, a score-over-time chart and the final ranking
function renderEndStats(heroId) {
  const box = document.getElementById('gameover-details');
  if (!box) return;
  const st = state.stats || newStats(state.players.length);
  const mine = st.players[heroId] || {};
  const parts = realmScoreParts(heroId), total = Math.max(1, parts.cities + parts.techs + parts.land + parts.army);
  const seg = (k, label, color) => `<span class="bd-seg" style="width:${(100 * parts[k] / total).toFixed(1)}%;background:${color}" title="${label} ${parts[k]}"></span>`;
  const legend = (label, v, color) => `<span class="bd-key"><i style="background:${color}"></i>${label} ${v}</span>`;
  const C = ['#fbbf24', '#60a5fa', '#34d399', '#f87171'];
  const raw = parts.cities + parts.techs + parts.land + parts.army;
  const bonusMul = SCORE_BONUS[state.settings.difficulty] || 1;
  const header = !hotseat() && bonusMul > 1 ? t('go.yourScore', { raw, bonus: bonusMul, diff: t('diff.' + state.settings.difficulty), final: Math.round(raw * bonusMul) }) : t('go.yourScoreFlat', { final: raw });
  const breakdown = `<div class="go-section"><div class="go-h">${header}</div>
    <div class="bd-bar">${seg('cities', t('go.breakdown.cities'), C[0])}${seg('techs', t('go.breakdown.research'), C[1])}${seg('land', t('go.breakdown.land'), C[2])}${seg('army', t('go.breakdown.army'), C[3])}</div>
    <div class="bd-legend">${legend(t('go.breakdown.cities'), parts.cities, C[0])}${legend(t('go.breakdown.research'), parts.techs, C[1])}${legend(t('go.breakdown.land'), parts.land, C[2])}${legend(t('go.breakdown.army'), parts.army, C[3])}</div>
    <div class="go-line">${t('go.statsLine', { kills: mine.kills || 0, lost: mine.lost || 0, trained: mine.trained || 0, captured: mine.captured || 0 })}</div></div>`;
  // Chart: one line per realm, the hero's drawn thick
  const H = st.history.length ? st.history : [state.players.map(p => realmScore(p.id))];
  const W = 300, Ht = 110, max = Math.max(1, ...H.flat());
  const pt = (i, v) => `${(H.length === 1 ? W : (i * W) / (H.length - 1)).toFixed(1)},${(Ht - (v / max) * (Ht - 6) - 2).toFixed(1)}`;
  const lines = state.players.map(p => `<polyline points="${H.map((row, i) => pt(i, row[p.id] || 0)).join(' ')}" fill="none" stroke="${p.faction.color}" stroke-width="${p.id === heroId ? 3.2 : 1.4}" stroke-linejoin="round" opacity="${p.id === heroId ? 1 : 0.75}"/>`).join('');
  const chart = H.length < 2 ? `<div class="go-section"><div class="go-h">${t('go.chartTitle')}</div><div class="go-line">${t('go.chartEmpty')}</div></div>` : `<div class="go-section"><div class="go-h">${t('go.chartTitle')}</div>
    <svg class="go-chart" viewBox="-2 -2 ${W + 4} ${Ht + 4}" role="img" aria-label="${t('go.chartTitle')}">${lines}</svg></div>`;
  // Ranking
  const rows = state.players.map(p => ({ p, score: p.alive ? realmScore(p.id) : 0, cities: state.cities.filter(c => c.owner === p.id).length }))
    .sort((a, b) => b.score - a.score || b.cities - a.cities);
  const rank = `<div class="go-section"><div class="go-h">${t('go.ranking')}</div><ol class="go-rank">${rows.map(r => `<li class="${r.p.id === heroId ? 'me' : ''}"><i style="background:${r.p.faction.color}"></i><span>${r.p.faction.name}</span><b>${r.p.alive ? r.score : t('go.outTurn', { n: st.out[r.p.id] || state.turn })}</b><small>${r.cities === 1 ? t('go.cityOne') : t('go.cityMany', { n: r.cities })}</small></li>`).join('')}</ol></div>`;
  box.innerHTML = breakdown + chart + rank;
}
