// The minified dist/web keeps the shell layout, the copyright banner, and
// accept secret injection via tools/apply-online.js.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const root = path.join(__dirname, '..');
const dest = path.join(root, 'dist', 'web');

function built() {
  const r = spawnSync(process.execPath, [path.join(root, 'tools/build.js')], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr || r.stdout);
  return r.stdout;
}

test('minified output keeps entry banners, script names and the service worker list', () => {
  const log = built();
  assert.match(log, /minified/);
  for (const rel of ['index.html', 'share.html', 'css/style.css', 'js/main.js', 'sw.js']) {
    const text = fs.readFileSync(path.join(dest, rel), 'utf8');
    assert.match(text, /Copyright \(c\) 2026 PolyRealm\. All rights reserved\./, rel);
  }
  const html = fs.readFileSync(path.join(dest, 'index.html'), 'utf8');
  const sw = fs.readFileSync(path.join(dest, 'sw.js'), 'utf8');
  const scripts = [...html.matchAll(/<script src="(js\/[^"]+)"/g)].map(m => m[1]);
  assert.ok(scripts.includes('js/main.js') && scripts.includes('js/config.js'));
  const missing = scripts.filter(s => !sw.includes(`'${s}'`) && !sw.includes(`"${s}"`));
  assert.deepEqual(missing, [], 'minified sw.js must still list every script');
  assert.ok(fs.existsSync(path.join(dest, 'vendor', 'supabase.js')));
  assert.ok(fs.existsSync(path.join(dest, 'icon-512.png')));
});

test('apply-online.js injects secrets into the minified output without touching web/', () => {
  built();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'polyrealm-online-'));
  fs.cpSync(dest, tmp, { recursive: true });
  const beforeCfg = fs.readFileSync(path.join(root, 'web/js/config.js'), 'utf8');
  const beforeHtml = fs.readFileSync(path.join(root, 'web/index.html'), 'utf8');
  const url = 'https://example-project.supabase.co';
  const key = 'test-anon-key';
  const r = spawnSync(process.execPath, [path.join(root, 'tools/apply-online.js'), tmp], {
    encoding: 'utf8',
    env: { ...process.env, SUPABASE_URL: url, SUPABASE_ANON_KEY: key }
  });
  assert.equal(r.status, 0, r.stderr || r.stdout);
  const cfg = fs.readFileSync(path.join(tmp, 'js/config.js'), 'utf8');
  const html = fs.readFileSync(path.join(tmp, 'index.html'), 'utf8');
  assert.match(cfg, /SUPABASE_URL:\s*"https:\/\/example-project\.supabase\.co"/);
  assert.match(cfg, /SUPABASE_ANON_KEY:\s*"test-anon-key"/);
  assert.match(html, /connect-src 'self' https:\/\/example-project\.supabase\.co wss:\/\/example-project\.supabase\.co/);
  assert.equal(fs.readFileSync(path.join(root, 'web/js/config.js'), 'utf8'), beforeCfg);
  assert.equal(fs.readFileSync(path.join(root, 'web/index.html'), 'utf8'), beforeHtml);
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('apply-online.js injects a GoatCounter site code into the minified output', () => {
  built();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'polyrealm-goat-'));
  fs.cpSync(dest, tmp, { recursive: true });
  const beforeCfg = fs.readFileSync(path.join(root, 'web/js/config.js'), 'utf8');
  const beforeIndex = fs.readFileSync(path.join(root, 'web/index.html'), 'utf8');
  const r = spawnSync(process.execPath, [path.join(root, 'tools/apply-online.js'), tmp], {
    encoding: 'utf8',
    env: { ...process.env, GOATCOUNTER_CODE: 'polyrealm-test', SUPABASE_URL: '', SUPABASE_ANON_KEY: '' }
  });
  assert.equal(r.status, 0, r.stderr || r.stdout);
  const cfg = fs.readFileSync(path.join(tmp, 'js/config.js'), 'utf8');
  const html = fs.readFileSync(path.join(tmp, 'index.html'), 'utf8');
  assert.match(cfg, /GOATCOUNTER_CODE:\s*"polyrealm-test"/);
  assert.match(html, /script-src 'self' https:\/\/gc\.zgo\.at/);
  assert.match(html, /connect-src 'self' https:\/\/polyrealm-test\.goatcounter\.com/);
  assert.match(html, /img-src 'self'[^;]*polyrealm-test\.goatcounter\.com/);
  assert.equal(fs.readFileSync(path.join(root, 'web/js/config.js'), 'utf8'), beforeCfg);
  assert.equal(fs.readFileSync(path.join(root, 'web/index.html'), 'utf8'), beforeIndex);
  const sw = fs.readFileSync(path.join(tmp, 'sw.js'), 'utf8');
  assert.match(sw, /gc\.zgo\.at/);
  assert.match(sw, /goatcounter\.com/);
  // The official count script is not in the shell cache list.
  assert.doesNotMatch(sw, /gc\.zgo\.at\/count/);
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('built output does not load GoatCounter while the code is empty', () => {
  built();
  for (const rel of ['index.html', 'share.html']) {
    const text = fs.readFileSync(path.join(dest, rel), 'utf8');
    assert.doesNotMatch(text, /data-goatcounter/);
    assert.doesNotMatch(text, /gc\.zgo\.at/);
  }
  const cfg = fs.readFileSync(path.join(dest, 'js/config.js'), 'utf8');
  assert.match(cfg, /GOATCOUNTER_CODE:\s*(?:''|"")/);
});
