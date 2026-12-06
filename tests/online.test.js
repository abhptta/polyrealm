'use strict';
// Online accounts and leaderboard: the UI stays hidden when keys are empty;
// a mocked client can sign in, queue scores offline, and render a board.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');
const http = require('http');

const CHROME = process.env.CHROME_PATH || ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => fs.existsSync(p));
const root = path.join(__dirname, '../web');
let server, port, browser;

function serve() {
  return new Promise(resolve => {
    server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      const file = path.join(root, urlPath === '/' ? 'index.html' : urlPath);
      if (!file.startsWith(root + path.sep)) { res.writeHead(403); return res.end(); }
      fs.readFile(file, (err, body) => {
        if (err) { res.writeHead(404); return res.end(); }
        const ext = path.extname(file);
        const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
        res.writeHead(200, { 'Content-Type': types[ext] || 'application/octet-stream' });
        res.end(body);
      });
    }).listen(0, '127.0.0.1', () => { port = server.address().port; resolve(); });
  });
}

async function openPage() {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => {
    localStorage.setItem('polyrealm.prefs', JSON.stringify({ lang: 'en', langChosen: true, tutorialDone: true, tips: false }));
  });
  await page.goto(`http://127.0.0.1:${port}/`);
  page._errors = errors;
  return page;
}

function mockInstaller() {
  // Installed before onlineInit. Captures inserts and serves a fake leaderboard.
  window.__scoreInserts = [];
  window.__otpSent = [];
  const user = { id: 'user-1', email: 'player@example.com' };
  const session = { user };
  let signedIn = true;
  const rows = [
    { rank: 1, display_name: 'Adler', score: 4200, is_you: false },
    { rank: 2, display_name: 'You', score: 3900, is_you: true },
    { rank: 3, display_name: 'Berg', score: 2100, is_you: false }
  ];
  window.__supabaseCreateClient = () => ({
    auth: {
      onAuthStateChange(cb) { this._cb = cb; },
      async getSession() { return { data: { session: signedIn ? session : null } }; },
      async signInWithOtp(opts) { window.__otpSent.push(opts); return { error: null }; },
      async verifyOtp() { signedIn = true; if (this._cb) this._cb('SIGNED_IN', session); return { error: null }; },
      async signOut() { signedIn = false; if (this._cb) this._cb('SIGNED_OUT', null); return { error: null }; }
    },
    from(table) {
      return {
        select() { return this; },
        eq() { return this; },
        async maybeSingle() {
          if (table === 'profiles') return { data: { id: user.id, display_name: 'You' } };
          return { data: null };
        },
        async insert(row) {
          window.__scoreInserts.push({ table, row });
          return { error: null };
        }
      };
    },
    async rpc(name, args) {
      window.__lastRpc = { name, args };
      return { data: rows, error: null };
    }
  });
}

before(async () => { await serve(); browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] }); });
after(async () => { await browser.close(); server.close(); });

test('sign-in and leaderboard stay hidden when config keys are empty', async () => {
  const page = await openPage();
  const hidden = await page.evaluate(() => {
    const auth = document.getElementById('btn-launcher-auth');
    const lb = document.getElementById('btn-launcher-lb');
    return { enabled: onlineEnabled(), authHidden: !auth || auth.hidden, lbHidden: !lb || lb.hidden };
  });
  assert.equal(hidden.enabled, false);
  assert.equal(hidden.authHidden, true);
  assert.equal(hidden.lbHidden, true);
  assert.deepEqual(page._errors, []);
  await page.close();
});

test('mocked client signs in, queues a score, flushes, and lists a rank', async () => {
  const page = await openPage();
  await page.evaluate(mockInstaller);
  await page.evaluate(async () => {
    APP_CONFIG.SUPABASE_URL = 'https://example.supabase.co';
    APP_CONFIG.SUPABASE_ANON_KEY = 'anon-test-key';
    await onlineInit();
  });
  const ready = await page.evaluate(() => ({ enabled: onlineEnabled(), name: onlineUser() && onlineUser().display_name, authHidden: document.getElementById('btn-launcher-auth').hidden }));
  assert.equal(ready.enabled, true);
  assert.equal(ready.name, 'You');
  assert.equal(ready.authHidden, false);

  await page.evaluate(() => { navigator.__onLine = true; Object.defineProperty(navigator, 'onLine', { get() { return true; }, configurable: true }); });
  const flushed = await page.evaluate(async () => {
    submitOnlineScore({ mode: 'chronicle', map: 'sw_mountains', difficulty: 'normal', score: 3900, turns: 30, daily_date: null });
    // flush is async; wait a tick
    await new Promise(r => setTimeout(r, 0));
    return { inserts: window.__scoreInserts, queue: JSON.parse(localStorage.getItem(APP_CONFIG.SAVE_KEY + '.scoreQueue') || '[]') };
  });
  assert.ok(flushed.inserts.length >= 1, 'expected a scores insert');
  assert.equal(flushed.inserts[0].table, 'scores');
  assert.equal(flushed.inserts[0].row.user_id, 'user-1');
  assert.equal(flushed.inserts[0].row.score, 3900);
  assert.equal(flushed.queue.length, 0);

  await page.evaluate(() => openLeaderboard());
  const board = await page.evaluate(() => ({
    note: document.getElementById('lb-note').textContent,
    rows: [...document.querySelectorAll('#lb-list li')].map(li => li.textContent),
    visible: document.getElementById('lb-screen').style.display === 'flex'
  }));
  assert.equal(board.visible, true);
  assert.ok(/2/.test(board.note), board.note);
  assert.ok(board.rows.some(r => r.includes('Adler') && r.includes('4200')));
  assert.ok(board.rows.some(r => r.includes('You')));
  assert.deepEqual(page._errors.filter(e => !/supabase vendor/i.test(e)), []);
  await page.close();
});

test('offline submissions stay in the queue until a flush', async () => {
  const page = await openPage();
  await page.evaluate(mockInstaller);
  await page.evaluate(async () => {
    APP_CONFIG.SUPABASE_URL = 'https://example.supabase.co';
    APP_CONFIG.SUPABASE_ANON_KEY = 'anon-test-key';
    Object.defineProperty(navigator, 'onLine', { get() { return false; }, configurable: true });
    await onlineInit();
    submitOnlineScore({ mode: 'daily', map: 'crown', difficulty: 'normal', score: 12, turns: 30, daily_date: '2026-12-06' });
  });
  const queued = await page.evaluate(() => JSON.parse(localStorage.getItem(APP_CONFIG.SAVE_KEY + '.scoreQueue') || '[]'));
  const inserts = await page.evaluate(() => window.__scoreInserts.length);
  assert.equal(queued.length, 1);
  assert.equal(queued[0].mode, 'daily');
  assert.equal(inserts, 0);
  await page.close();
});
