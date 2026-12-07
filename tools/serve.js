// Serves web/ (or WEB_ROOT) at http://localhost:8080 (PORT to change). No dependencies, local only.
// Run: npm start
// BASE_PATH=/polyrealm serves the same files under that prefix (GitHub Pages sub-path).
const http = require('http');
const fs = require('fs');
const path = require('path');
const root = path.resolve(process.env.WEB_ROOT || path.join(__dirname, '../web'));
const port = Number(process.env.PORT) || 8080;
const base = (process.env.BASE_PATH || '').replace(/\/$/, '');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml' };

http.createServer((req, res) => {
  let urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (base) {
    if (urlPath === base || urlPath === base + '/') urlPath = '/';
    else if (urlPath.startsWith(base + '/')) urlPath = urlPath.slice(base.length);
    else { res.writeHead(404); return res.end('Not found'); }
  }
  const file = path.join(root, urlPath === '/' ? 'index.html' : urlPath);
  if (!file.startsWith(root + path.sep)) { res.writeHead(403); return res.end('Forbidden'); }
  fs.readFile(file, (err, body) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(body);
  });
}).listen(port, '127.0.0.1', () => console.log(`PolyRealm running at http://localhost:${port}${base || ''}  (Ctrl+C to stop)`));
