'use strict';
// Screenshots for the 1.0-rc1 report: sign-in (DE), leaderboard with mock data (DE),
// language switch, and the bilingual share page.
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');
const http = require('http');

const CHROME = process.env.CHROME_PATH || ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => fs.existsSync(p));
const out = process.env.SHOTS_DIR || path.join(__dirname, 'screenshots/features');
fs.mkdirSync(out, { recursive: true });
const root = path.join(__dirname, '../web');

function installMock() {
  const user = { id: 'user-1', email: 'ada@example.com' };
  const session = { user };
  const rows = [
    { rank: 1, display_name: 'Adlerhorst', score: 5120, is_you: false },
    { rank: 2, display_name: 'Du', score: 4380, is_you: true },
    { rank: 3, display_name: 'Bergwacht', score: 3010, is_you: false },
    { rank: 4, display_name: 'Nachtfalter', score: 2220, is_you: false },
    { rank: 5, display_name: 'Steinreich', score: 1800, is_you: false }
  ];
  window.__supabaseCreateClient = () => ({
    auth: {
      onAuthStateChange(cb) { this._cb = cb; },
      async getSession() { return { data: { session } }; },
      async signInWithOtp() { return { error: null }; },
      async verifyOtp() { return { error: null }; },
      async signOut() { return { error: null }; }
    },
    from() {
      return {
        select() { return this; }, eq() { return this; },
        async maybeSingle() { return { data: { id: user.id, display_name: 'Du' } }; },
        async insert() { return { error: null }; }
      };
    },
    async rpc() { return { data: rows, error: null }; }
  });
}

(async () => {
  const server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.join(root, urlPath === '/' ? 'index.html' : urlPath);
    if (!file.startsWith(root + path.sep)) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, body) => {
      if (err) { res.writeHead(404); return res.end('no'); }
      const ext = path.extname(file);
      const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
      res.writeHead(200, { 'Content-Type': types[ext] || 'application/octet-stream' });
      res.end(body);
    });
  }).listen(0, '127.0.0.1');
  await new Promise(r => server.on('listening', r));
  const port = server.address().port;
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await context.newPage();

  // Language first-launch (German default, both choices visible)
  await page.addInitScript(() => { localStorage.clear(); });
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.waitForSelector('#lang-screen', { state: 'visible' });
  await page.screenshot({ path: path.join(out, 'language-switch.png'), fullPage: false });

  // Sign-in in German
  await page.click('#btn-lang-continue');
  await page.waitForSelector('#lang-screen', { state: 'hidden' });
  await page.evaluate(installMock);
  await page.evaluate(async () => {
    APP_CONFIG.SUPABASE_URL = 'https://example.supabase.co';
    APP_CONFIG.SUPABASE_ANON_KEY = 'anon-test-key';
    // Force the email step even though the mock already has a profile
    await onlineInit();
    document.getElementById('btn-launcher-auth').hidden = false;
    openAuth();
  });
  await page.waitForSelector('#auth-screen', { state: 'visible' });
  await page.locator('#auth-email').fill('ada@example.com');
  await page.screenshot({ path: path.join(out, 'signin-de.png') });

  // Leaderboard with mock data, German chrome
  await page.evaluate(() => {
    document.getElementById('auth-screen').style.display = 'none';
    openLeaderboard();
  });
  await page.waitForSelector('#lb-screen', { state: 'visible' });
  await page.waitForSelector('#lb-list li');
  await page.screenshot({ path: path.join(out, 'leaderboard-de.png') });

  // Share page (German first)
  await page.goto(`http://127.0.0.1:${port}/share.html`);
  await page.screenshot({ path: path.join(out, 'share-page.png'), fullPage: true });

  console.log('wrote screenshots to', out);
  await browser.close();
  server.close();
})().catch(e => { console.error(e); process.exit(1); });
