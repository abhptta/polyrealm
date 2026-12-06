// End-to-end: setup options (rivals, map size) and pass-and-play with the handoff
// screen, on an iPhone viewport with real taps. Fails on any console error.
// Run: node tests/hotseat.js   (part of npm test)
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');

const CHROME = process.env.CHROME_PATH || ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => fs.existsSync(p));
const URL = 'file://' + path.resolve(process.env.POLYREALM_FILE || path.join(__dirname, '../web/index.html'));
const SHOTS = require('./shots').shotsDir('features');

function check(cond, msg) {
  if (!cond) throw new Error('FAILED: ' + msg);
  console.log('  ok -', msg);
}

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    const errors = [];
    page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });
    page.on('pageerror', e => errors.push(e.message));
    console.log('setup options + pass-and-play (iPhone)');
    await page.goto(URL);
    await page.evaluate(() => { localStorage.clear(); localStorage.setItem('polyrealm.prefs', JSON.stringify({ tutorialDone: true, tips: false, lang: 'en', langChosen: true })); });
    await page.reload();
    await page.tap('#btn-open-launcher');
    await page.tap('.map-card[data-map=continental]');
    await page.tap('#opponents-seg [data-opponents="2"]');
    await page.tap('#size-seg [data-size="s"]');
    check(await page.textContent('#size-s') === '18×18 · quick' && await page.textContent('[data-chip=continental]') === '18×18', 'size buttons and map chip show the real board size');
    await page.tap('#humans-seg [data-humans="2"]');
    await page.evaluate(() => document.getElementById('opponents-seg').scrollIntoView({ block: 'start' }));
    await page.screenshot({ path: `${SHOTS}/setup-options.png` });
    await page.tap('#btn-start-battle');
    const s = await page.evaluate(() => ({ n: state.players.length, size: state.gridSize, humans: state.players.filter(p => p.isHuman).length }));
    check(s.n === 3 && s.size === 18 && s.humans === 2, `game has 2 rivals on an 18x18 board with 2 humans (${JSON.stringify(s)})`);
    const p2 = await page.evaluate(() => state.players[1].faction.name);

    await page.tap('#btn-end-turn');
    check(await page.isVisible('#handoff-screen'), 'ending the turn shows the handoff screen');
    check(await page.textContent('#handoff-title') === p2, `it names the next player (${p2})`);
    const cover = await page.evaluate(() => {
      const el = document.getElementById('handoff-screen');
      const r = el.getBoundingClientRect();
      return { full: r.width >= innerWidth && r.height >= innerHeight, bg: getComputedStyle(el).backgroundImage, hud: document.getElementById('hud').style.display };
    });
    check(cover.full && cover.bg.includes('gradient') && cover.hud === 'none', 'the handoff screen covers the whole board with an opaque background and hides the HUD');
    await page.waitForTimeout(500); // let the card finish popping in
    await page.screenshot({ path: `${SHOTS}/pass-and-play-handoff.png` });

    // Reopen the app during the handoff: the board must stay hidden
    await page.reload();
    await page.tap('#btn-continue');
    check(await page.isVisible('#handoff-screen'), 'continuing a saved game mid-handoff shows the handoff screen, not the board');

    await page.tap('#btn-handoff-ready');
    check(await page.textContent('#hud-faction') === p2, `after "Start my turn" the HUD belongs to ${p2}`);
    check(await page.evaluate(() => me() === 1 && state.units.filter(u => u.owner === 1).every(u => !u.moved)), 'player 2 controls their own ready units');
    await page.tap('#btn-end-turn');
    check(await page.evaluate(() => me() === 0 && state.turn === 2 && state.handoff), 'after player 2 the AI plays and turn 2 hands back to player 1');
    check(errors.length === 0, 'zero console errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
    console.log('\nHOTSEAT CHECKS PASSED');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e.message); process.exit(1); });
