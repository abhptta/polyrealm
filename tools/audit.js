// Adversarial probes used by docs/QUALITY_REVIEW.md. Each probe prints PASS/FAIL
// with the observed value. Run: node tools/audit.js
const { chromium } = require('playwright-core');
const fs = require('fs'), path = require('path');
const CHROME = process.env.CHROME_PATH || ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => fs.existsSync(p));
const URL = 'file://' + path.resolve(process.env.POLYREALM_FILE || path.join(__dirname, '../web/index.html'));
const results = [];
const report = (area, name, ok, observed) => { results.push({ area, name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'} [${area}] ${name} -> ${observed}`); };

async function fresh(browser, save, viewport = { width: 390, height: 844 }, dpr = 1) {
  const ctx = await browser.newContext({ viewport, hasTouch: true, deviceScaleFactor: dpr });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('dialog', d => d.accept());
  await page.goto(URL);
  await page.evaluate(s => { localStorage.clear(); if (s !== undefined) localStorage.setItem(APP_CONFIG.SAVE_KEY, s); }, save);
  await page.reload();
  return { page, errors, ctx };
}

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });

  // Robustness: corrupt / partial saves must not crash the launcher or Continue
  for (const [label, save] of [['invalid JSON', '{not json'], ['v1 with empty players', '{"v":1,"players":[],"map":[]}'], ['v1 missing map', '{"v":1,"turn":3,"players":[{"id":0,"factionId":"gondor"}]}'], ['unknown faction', null]]) {
    let s = save;
    if (label === 'unknown faction') {
      const { page, ctx } = await fresh(browser);
      await page.tap('#btn-open-launcher'); await page.tap('#btn-start-battle');
      s = await page.evaluate(() => { const d = JSON.parse(localStorage.getItem(APP_CONFIG.SAVE_KEY)); d.players[1].factionId = 'nope'; return JSON.stringify(d); });
      await ctx.close();
    }
    const { page, errors, ctx } = await fresh(browser, s);
    const cont = await page.isVisible('#btn-continue');
    if (cont) { await page.tap('#btn-continue'); await page.waitForTimeout(200); await page.evaluate(() => typeof endTurn === 'function' && state.map.length && endTurn()).catch(e => errors.push(String(e))); }
    const launcherOk = await page.isVisible('#launcher-screen') || await page.isVisible('#hud');
    report('robustness', `corrupt save (${label}) handled without errors`, errors.length === 0 && launcherOk, errors.length ? errors[0].slice(0, 90) : `continue shown=${cont}`);
    await ctx.close();
  }

  // Robustness: an uncaught error shows a friendly message
  {
    const { page, ctx } = await fresh(browser);
    await page.evaluate(() => setTimeout(() => { throw new Error('probe'); }, 0));
    await page.waitForTimeout(100);
    const shown = await page.evaluate(() => !!document.querySelector('#error-screen') && getComputedStyle(document.querySelector('#error-screen')).display !== 'none');
    report('robustness', 'error boundary shows a friendly message', shown, `error screen visible=${shown}`);
    await ctx.close();
  }

  // Performance: render cost per frame, zoomed out: the default board, then the biggest one
  for (const [size, opponents] of [['m', 3], ['l', 5], ['l', 9]]) {
    const { page, ctx } = await fresh(browser, undefined, { width: 1366, height: 1024 }, 2);
    await page.tap('#btn-open-launcher'); await page.tap('.map-card[data-map=sw_mountains]');
    await page.tap(`#size-seg [data-size="${size}"]`); await page.tap(`#opponents-seg [data-opponents="${opponents}"]`);
    await page.tap('#btn-start-battle');
    await page.evaluate(() => {
      // Mid-game board: AI turns put units and cities everywhere, then show the whole map
      for (let i = 0; i < 15 && !state.gameOver; i++) endTurn();
      state.gameOver = null;
      state.map.forEach(r => r.forEach(t => { t.explored = true; }));
      state.camera.zoom = MIN_ZOOM;
      drawFrame();
    });
    await page.waitForTimeout(300); // let the zoom settle, as it does between a player's gestures
    const ms = await page.evaluate(() => {
      const batches = [];
      for (let b = 0; b < 5; b++) { const t0 = performance.now(); for (let i = 0; i < 20; i++) { drawFrame(); ctx.getImageData(0, 0, 1, 1); } batches.push((performance.now() - t0) / 20); }
      return batches.sort((a, b) => a - b)[2];
    });
    report('performance', `drawFrame under 12ms on iPad Retina (dpr2), ${await page.evaluate(() => state.gridSize)}x grid, ${opponents + 1} realms, fully explored, zoomed out`, ms < 12, ms.toFixed(2) + ' ms');
    const pinchMs = await page.evaluate(() => {
      // Zoom changes every frame, as during a pinch: the cache is stretched, not rebuilt
      const batches = [];
      for (let b = 0; b < 5; b++) { const t0 = performance.now(); for (let i = 0; i < 20; i++) { state.camera.zoom = MIN_ZOOM + 0.002 * ((b * 20 + i) % 50); drawFrame(); ctx.getImageData(0, 0, 1, 1); } batches.push((performance.now() - t0) / 20); }
      return batches.sort((a, b) => a - b)[2];
    });
    report('performance', `drawFrame under 16ms while pinch-zooming (${opponents + 1} realms)`, pinchMs < 16, pinchMs.toFixed(2) + ' ms');
    const turnMs = await page.evaluate(() => { state.gameOver = null; const t0 = performance.now(); for (let i = 0; i < 10 && !state.gameOver; i++) endTurn(); return (performance.now() - t0) / 10; });
    report('performance', `AI end turn under 50ms (${opponents} rivals)`, turnMs < 50, turnMs.toFixed(1) + ' ms');
    await ctx.close();
  }

  // Accessibility: every button has an accessible name; canvas has a label; text scales
  {
    const { page, ctx } = await fresh(browser);
    await page.tap('#btn-open-launcher'); await page.tap('#btn-start-battle');
    const unnamed = await page.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent && !(b.getAttribute('aria-label') || b.textContent.trim())).map(b => b.id || b.className));
    report('accessibility', 'all visible buttons have an accessible name', unnamed.length === 0, unnamed.join(',') || 'none unnamed');
    const canvasLabel = await page.evaluate(() => canvas.getAttribute('aria-label') || canvas.getAttribute('role'));
    report('accessibility', 'game canvas has a role/label', !!canvasLabel, String(canvasLabel));
    const live = await page.evaluate(() => document.getElementById('toast').getAttribute('aria-live'));
    report('accessibility', 'toasts are announced (aria-live)', !!live, String(live));
    const cb = await page.evaluate(() => typeof prefs !== 'undefined' && 'colorblind' in prefs);
    report('accessibility', 'colour-blind palette option exists', cb, String(cb));
    const ts = await page.evaluate(() => typeof prefs !== 'undefined' && 'textScale' in prefs);
    report('accessibility', 'text scale option exists', ts, String(ts));
    await ctx.close();
  }

  // Gameplay features from the brief / concept
  {
    const { page, ctx } = await fresh(browser);
    const has = await page.evaluate(() => ({
      difficulty: !!document.querySelector('[data-difficulty]'),
      tutorial: typeof startTutorial === 'function',
      tech: typeof TECHS !== 'undefined',
      nextUnit: !!document.getElementById('btn-next-unit'),
      summary: typeof showTurnSummary === 'function'
    }));
    for (const [k, v] of Object.entries(has)) report('gameplay', `${k} exists`, v, String(v));
    await ctx.close();
  }

  // Security of the player build
  {
    const html = fs.readFileSync(path.join(__dirname, '../web/index.html'), 'utf8');
    const csp = /Content-Security-Policy/.test(html);
    report('security', 'index.html sets a Content-Security-Policy', csp, String(csp));
    const cfg = fs.readFileSync(path.join(__dirname, '../web/js/config.js'), 'utf8');
    report('security', 'DEV_MODE is false', /DEV_MODE:\s*false/.test(cfg), cfg.match(/DEV_MODE:\s*\w+/)[0]);
    const remote = [...fs.readdirSync(path.join(__dirname, '../web/js'))].filter(f => /https?:\/\//.test(fs.readFileSync(path.join(__dirname, '../web/js', f), 'utf8')));
    const sw = fs.existsSync(path.join(__dirname, '../web/sw.js')) && /serviceWorker/.test(fs.readFileSync(path.join(__dirname, '../web/js/main.js'), 'utf8'));
    report('release', 'PWA works offline (service worker registered)', sw, String(sw));
    report('security', 'no remote URLs in game code', remote.length === 0, remote.join(',') || 'none');
  }

  // Release readiness: files that should exist
  const root = path.join(__dirname, '..');
  for (const f of ['CHANGELOG.md', 'docs/PRIVACY.md', 'docs/RELEASE_CHECKLIST.md', '.github/workflows/ci.yml', 'eslint.config.js', 'tests/unit.test.js']) {
    report('release', `${f} exists`, fs.existsSync(path.join(root, f)), String(fs.existsSync(path.join(root, f))));
  }

  await browser.close();
  const byArea = {};
  results.forEach(r => { byArea[r.area] = byArea[r.area] || [0, 0]; byArea[r.area][1]++; if (r.ok) byArea[r.area][0]++; });
  console.log('\nSUMMARY ' + Object.entries(byArea).map(([a, [p, t]]) => `${a} ${p}/${t}`).join(' | '));
})();
