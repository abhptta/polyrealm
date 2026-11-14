// Turns docs/ai-sim.json (written by tools/ai-sim.js) into a results card:
// docs/ai-sim.html and tests/screenshots/features/ai-vs-ai.png.
// Run: node tools/ai-sim-report.js
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const CHROME = process.env.CHROME_PATH || ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => fs.existsSync(p));
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/ai-sim.json'), 'utf8'));
const COLORS = { smart: '#34d399', classic: '#94a3b8', easy: '#60a5fa', normal: '#fbbf24', hard: '#f87171' };
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

function bars(label, entries, max, fmt) {
  return `<div class="metric"><h3>${label}</h3>${entries.map(([name, v]) => `
    <div class="row"><span class="name">${esc(name)}</span>
      <div class="track"><div class="fill" style="width:${Math.max(2, (100 * v) / max)}%;background:${COLORS[name] || '#a78bfa'}"></div></div>
      <span class="val">${fmt(v)}</span></div>`).join('')}</div>`;
}

const sections = data.results.map(r => {
  const e = Object.entries(r.stats);
  const per = k => e.map(([n, s]) => [n, s[k] / s.seats]);
  return `<section><h2>${esc(r.name)}</h2><p class="sub">${r.games} seeded games, up to ${data.turns} turns (average ${r.avgTurns})</p>
    ${bars('Games won', e.map(([n, s]) => [n, s.winShare]), 100, v => `${v}%`)}
    ${bars('Survived to the end', e.map(([n, s]) => [n, (100 * s.survived) / s.seats]), 100, v => `${Math.round(v)}%`)}
    ${bars('Kills per unit lost', e.map(([n, s]) => [n, s.kills / Math.max(1, s.lost)]), 1.6, v => v.toFixed(2))}
    ${bars('Cities held at the end', per('cities'), Math.max(...per('cities').map(x => x[1])), v => v.toFixed(1))}</section>`;
}).join('');

const html = `<!doctype html><html><head><meta charset="utf-8"><title>PolyRealm AI-vs-AI</title><style>
body{margin:0;background:radial-gradient(circle at 50% 0,#1e293b,#06080d 70%);color:#e2e8f0;font:15px/1.4 -apple-system,system-ui,"Segoe UI",Roboto,sans-serif;padding:28px 22px}
h1{margin:0 0 4px;font-size:24px}h1 span{color:#fbbf24}.lead{color:#94a3b8;margin:0 0 18px;font-size:13px}
section{background:rgba(15,23,42,.85);border:1px solid #334155;border-radius:18px;padding:16px 16px 6px;margin-bottom:16px}
h2{margin:0;font-size:17px;color:#fbbf24}.sub{margin:2px 0 10px;color:#94a3b8;font-size:12px}
.metric{margin-bottom:12px}h3{margin:0 0 6px;font-size:12px;color:#cbd5e1;text-transform:uppercase;letter-spacing:.06em}
.row{display:flex;align-items:center;gap:8px;margin:4px 0}.name{width:58px;font-size:13px;text-transform:capitalize}
.track{flex:1;height:14px;background:#1e293b;border-radius:7px;overflow:hidden}.fill{height:100%;border-radius:7px}
.val{width:44px;text-align:right;font-variant-numeric:tabular-nums;font-size:13px;font-weight:600}
</style></head><body><h1>Poly<span>Realm</span> AI-vs-AI</h1>
<p class="lead">Smart = defend cities, focus fire, retreat to heal, planned research. Classic = same economy, no tactics. Generated ${data.date.slice(0, 10)} by tools/ai-sim.js.</p>
${sections}</body></html>`;

fs.writeFileSync(path.join(ROOT, 'docs/ai-sim.html'), html);
(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
  await page.goto('file://' + path.join(ROOT, 'docs/ai-sim.html'));
  const out = path.join(ROOT, 'tests/screenshots/features/ai-vs-ai.png'); // a tool, not a test: refreshes the committed chart
  await page.screenshot({ path: out, fullPage: true });
  await browser.close();
  console.log('wrote docs/ai-sim.html and', path.relative(ROOT, out));
})();
