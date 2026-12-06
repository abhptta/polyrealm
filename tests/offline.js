// Offline test: serves web/ over http, checks the service worker installs, the
// CSP raises no violations, and the game still starts with the network cut.
// Run: node tests/offline.js   (part of npm test)
const { chromium } = require('playwright-core');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const CHROME = process.env.CHROME_PATH || [
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
].find(p => fs.existsSync(p));
const PORT = 8000 + Math.floor(Math.random() * 900);

function check(cond, msg) {
  if (!cond) throw new Error('FAILED: ' + msg);
  console.log('  ok -', msg);
}

(async () => {
  const server = spawn(process.execPath, [path.join(__dirname, '../tools/serve.js')], { env: { ...process.env, PORT: String(PORT) } });
  await new Promise(r => server.stdout.once('data', r));
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    const errors = [];
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', e => errors.push(e.message));
    console.log('offline (PWA over http)');
    await page.addInitScript(() => localStorage.setItem('polyrealm.prefs', JSON.stringify({ lang: 'en', langChosen: true, tutorialDone: true, tips: false })));
    await page.goto(`http://localhost:${PORT}/`);
    const ready = await page.evaluate(() => navigator.serviceWorker.ready.then(r => !!r.active));
    check(ready, 'service worker is installed and active');
    await page.reload(); // let the worker control the page
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await context.setOffline(true);
    server.kill();
    await page.reload();
    await page.click('#btn-open-launcher');
    await page.click('#btn-start-battle');
    check(await page.evaluate(() => state.map.length > 0 && state.units.length > 0), 'a new game starts with the network off');
    check(await page.evaluate(() => document.getElementById('app-version').textContent.startsWith('Version ')), 'version is shown in Settings');
    check(errors.length === 0, 'no console errors or CSP violations' + (errors.length ? ': ' + errors.join(' | ') : ''));
    console.log('\nOFFLINE CHECKS PASSED');
  } finally {
    await browser.close();
    server.kill();
  }

  // Same checks from a GitHub Pages-style sub-path
  const SUB = '/polyrealm';
  const PORT2 = PORT + 1;
  const server2 = spawn(process.execPath, [path.join(__dirname, '../tools/serve.js')], { env: { ...process.env, PORT: String(PORT2), BASE_PATH: SUB } });
  await new Promise(r => server2.stdout.once('data', r));
  const browser2 = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  try {
    const context = await browser2.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    const errors = [];
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', e => errors.push(e.message));
    console.log('offline (PWA under ' + SUB + '/)');
    await page.addInitScript(() => localStorage.setItem('polyrealm.prefs', JSON.stringify({ lang: 'en', langChosen: true, tutorialDone: true, tips: false })));
    await page.goto(`http://localhost:${PORT2}${SUB}/`);
    const ready = await page.evaluate(() => navigator.serviceWorker.ready.then(r => !!r.active));
    check(ready, 'service worker is installed under the sub-path');
    await page.reload();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await context.setOffline(true);
    server2.kill();
    await page.reload();
    await page.click('#btn-open-launcher');
    await page.click('#btn-start-battle');
    check(await page.evaluate(() => state.map.length > 0 && state.units.length > 0), 'a new game starts offline from the sub-path');
    check(await page.evaluate(() => document.getElementById('app-version').textContent.startsWith('Version ')), 'version is shown in Settings from the sub-path');
    check(errors.length === 0, 'no console errors or CSP violations under the sub-path' + (errors.length ? ': ' + errors.join(' | ') : ''));
    console.log('\nOFFLINE SUB-PATH CHECKS PASSED');
  } finally {
    await browser2.close();
    server2.kill();
  }
})().catch(e => { console.error(e.message); process.exit(1); });
