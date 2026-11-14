// Builds dist/polyrealm.html: the whole game in ONE file (no dependencies),
// matching the concept's "single .html file" goal. Good for sharing a
// players-only copy: it contains no dev tools unless DEV_MODE is true.
// Run: node tools/build-single-file.js
const fs = require('fs');
const path = require('path');
const web = path.resolve(__dirname, '../web');
let html = fs.readFileSync(path.join(web, 'index.html'), 'utf8');

html = html.replace(/<link rel="stylesheet" href="([^"]+)" \/>/g, (_, href) =>
  `<style>\n${fs.readFileSync(path.join(web, href), 'utf8')}</style>`);
html = html.replace(/<script src="([^"]+)"><\/script>/g, (_, src) =>
  `<script>\n${fs.readFileSync(path.join(web, src), 'utf8')}</script>`);
// Images become data URIs and the PWA manifest link is dropped, so the
// single file has no relative references left to break.
html = html.replace(/(src|href)="([^"]+\.png)"/g, (_, attr, file) =>
  `${attr}="data:image/png;base64,${fs.readFileSync(path.join(web, file)).toString('base64')}"`);
html = html.replace(/\s*<link rel="manifest"[^>]*>/, '');
// Scripts are inlined in this copy, so its CSP must allow inline scripts (still no remote code)
html = html.replace("script-src 'self'", "script-src 'self' 'unsafe-inline'");

if (/DEV_MODE:\s*true/.test(html)) {
  console.error('Refusing to build: DEV_MODE is true in web/js/config.js (players must not get dev tools).');
  process.exit(1);
}
fs.mkdirSync(path.resolve(__dirname, '../dist'), { recursive: true });
const out = path.resolve(__dirname, '../dist/polyrealm.html');
fs.writeFileSync(out, html);
console.log(`Wrote ${out} (${Math.round(html.length / 1024)} KB)`);
