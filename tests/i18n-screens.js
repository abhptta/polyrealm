// End-to-end: in German, no leftover English on the main screens.
// Run: node tests/i18n-screens.js   (part of npm test)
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

const ALLOW = [
  'PolyRealm', 'Gondor', 'Rohan', 'Elves', 'Dwarves', 'Mordor',
  'Azure Imperium', 'Azure', 'Imperium', 'Samurai', 'Indian Empire', 'Chinese Empire',
  'Knights of Elysium', 'Elysium',
  'Berserker', 'Berserkers', 'Phalanx', 'Drill', 'Safari',
  'QR-Code', 'QR', 'Home-Bildschirm', 'Daily Realm',
  'Pangäa', 'Pangaea', 'Chronicle', 'VoiceOver',
  'Farm', 'Mine', 'LP', 'HP', 'HUD', 'iPhone', 'iPad'
];

const BANNED = [
  'the', 'and', 'with', 'of', 'cost', 'costs', 'starts', 'rivals', 'rival',
  'defence', 'defense', 'attack', 'turn', 'turns', 'city', 'cities', 'unit', 'units',
  'Farming', 'Riding', 'Archery', 'Mining', 'Masonry', 'Chivalry', 'Forestry',
  'Bronzework', 'Smithing', 'Siegecraft', 'Dragonlore', 'Seafaring', 'Battle Fury',
  'Warrior', 'Warriors', 'Archer', 'Archers', 'Spearman', 'Spearmen',
  'Swordsman', 'Swordsmen', 'Axeman', 'Axemen', 'Rider', 'Riders',
  'Knight', 'Knights', 'Catapult', 'Catapults', 'Warship', 'Warships',
  'Dragon', 'Dragons', 'Spartan', 'Spartans',
  'Unlocks', 'Build Farms', 'plains', 'gold less', 'starting gold'
];

function scan(label, text) {
  let cleaned = ' ' + text + ' ';
  const allow = ALLOW.slice().sort((a, b) => b.length - a.length);
  for (const name of allow) {
    const re = new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
    cleaned = cleaned.replace(re, ' ');
  }
  const hits = [];
  for (const word of BANNED) {
    const re = new RegExp('(^|[^A-Za-zÄÖÜäöüß])' + word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^A-Za-zÄÖÜäöüß]|$)', 'i');
    if (re.test(cleaned)) hits.push(word);
  }
  if (hits.length) {
    throw new Error('FAILED: English leftover on ' + label + ': ' + hits.join(', ') + '\n--- text ---\n' + text.slice(0, 2000));
  }
  console.log('  ok -', label, 'has no banned English');
}

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    const errors = [];
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', e => errors.push(e.message));
    console.log('German screens have no leftover English');
    await page.goto(URL);
    await page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('polyrealm.prefs', JSON.stringify({ tutorialDone: true, tips: false, lang: 'de', langChosen: true }));
    });
    await page.reload();
    await page.evaluate(() => { const lang = document.getElementById('lang-screen'); if (lang) lang.style.display = 'none'; });

    // Launcher
    // Prefer the visible start overlay
    const startText = await page.evaluate(() => {
      const ids = ['start-screen', 'launcher-screen', 'home', 'splash'];
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.style.display !== 'none') return el.innerText;
      }
      return document.body.innerText.slice(0, 1500);
    });
    scan('launcher', startText);

    await page.tap('#btn-open-launcher');
    await page.waitForTimeout(150);
    const setup = await page.evaluate(() => document.getElementById('setup-screen').innerText);
    scan('campaign setup', setup);

    // Every realm card and every map card, including premium ones
    const cards = await page.evaluate(() => ({
      realms: [...document.querySelectorAll('.faction-card')].map(c => c.innerText),
      maps: [...document.querySelectorAll('.map-card')].map(c => c.innerText)
    }));
    check(cards.realms.length === 10, 'all 10 realms are listed (' + cards.realms.length + ')');
    check(cards.maps.length >= 8, 'generated and premium maps are listed (' + cards.maps.length + ')');
    cards.realms.forEach((txt, i) => scan('realm card ' + (i + 1), txt));
    cards.maps.forEach((txt, i) => scan('map card ' + (i + 1), txt));

    await page.screenshot({ path: path.join(SHOTS, 'kampagne-einrichten-de.png'), fullPage: true });
    console.log('  ok - wrote campaign setup screenshot');

    await page.tap('.map-card[data-map=continental]');
    await page.tap('#btn-start-battle');
    await page.waitForFunction(() => typeof state !== 'undefined' && state.map && state.map.length && state.units.some(u => u.owner === 0));

    const hud = await page.evaluate(() => document.getElementById('hud').innerText);
    scan('in-game HUD', hud);

    await page.tap('#btn-next-unit');
    await page.waitForFunction(() => state.selectedTile && document.getElementById('selection-panel').style.display === 'flex');
    const panel = await page.evaluate(() => document.getElementById('selection-panel').innerText);
    scan('unit or city panel', panel);
    if (!/Krieger|Bogenschütze|Reiter|Speerträger/.test(panel)) {
      throw new Error('FAILED: expected a German generic unit name in the panel\n' + panel);
    }

    await page.tap('#btn-research');
    await page.waitForTimeout(100);
    const research = await page.evaluate(() => document.getElementById('research-screen').innerText);
    scan('tech tree', research);
    // Open each tech so unlock texts are visible at least once? The grid shows all names.
    const techNames = await page.evaluate(() => [...document.querySelectorAll('.tech-node b')].map(b => b.textContent));
    check(techNames.includes('Ackerbau') && techNames.includes('Kampfrausch') && techNames.includes('Bogenschiessen'), 'tech names are German (' + techNames.join(', ') + ')');
    check(!techNames.includes('Farming') && !techNames.includes('Riding'), 'no English tech names in the grid');
    // click one locked/available node for unlock text
    await page.evaluate(() => {
      const btn = document.querySelector('.tech-node');
      if (btn) btn.click();
    });
    const detail = await page.evaluate(() => document.getElementById('tech-detail').innerText);
    scan('tech detail', detail);
    await page.tap('#btn-research-close');

    await page.tap('#btn-menu');
    await page.tap('#btn-menu-codex');
    await page.waitForTimeout(100);
    const codex = await page.evaluate(() => document.getElementById('codex-screen').innerText);
    scan('codex', codex);
    await page.tap('#btn-codex-close');

    await page.tap('#btn-menu');
    await page.tap('#btn-menu-settings');
    await page.waitForTimeout(50);
    const settings = await page.evaluate(() => document.getElementById('settings-screen').innerText);
    scan('settings', settings);
    await page.tap('#btn-settings-close');

    await page.evaluate(() => {
      state.gameOver = 'defeat';
      if (typeof showGameOver === 'function') showGameOver();
    });
    await page.waitForTimeout(50);
    const go = await page.evaluate(() => document.getElementById('gameover-screen').innerText);
    scan('game over', go);

    check(errors.length === 0, 'no console errors (' + errors.join(' | ') + ')');
    console.log('GERMAN SCREEN CHECKS PASSED');
  } finally {
    await browser.close();
  }
})().catch(err => { console.error(err.stack || err); process.exit(1); });
