#!/usr/bin/env node
// Create a QR code and a printable card for the share page.
// Usage: node tools/make-qr.js [url]
// Default URL is a placeholder. Replace it with your GitHub Pages address before printing.
'use strict';
const fs = require('fs');
const path = require('path');
const QRCode = require('qrcode');

const url = process.argv[2] || 'https://YOUR-GITHUB-USER.github.io/polyrealm/';
const outDir = path.join(__dirname, '../web/share');
fs.mkdirSync(outDir, { recursive: true });
// Also copy to share/ at the repo root for the pamphlet.
const rootShare = path.join(__dirname, '../share');
fs.mkdirSync(rootShare, { recursive: true });

(async () => {
  const qrPath = path.join(outDir, 'qr.png');
  await QRCode.toFile(qrPath, url, { width: 1024, margin: 2, color: { dark: '#0b0e16', light: '#ffffff' } });
  // Printable 1050×1500 card (roughly A6 at 300 dpi-ish) with title, QR and the URL.
  const { createCanvas, loadImage } = (() => {
    try { return require('canvas'); } catch (e) { return {}; }
  })();
  const cardPath = path.join(outDir, 'qr-card.png');
  if (createCanvas) {
    const w = 1050, h = 1500;
    const c = createCanvas(w, h), ctx = c.getContext('2d');
    ctx.fillStyle = '#0b0e16'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 64px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('PolyRealm', w / 2, 160);
    ctx.font = '28px sans-serif'; ctx.fillStyle = '#94a3b8';
    ctx.fillText('Scanne den Code, um zu spielen', w / 2, 220);
    ctx.fillText('Scan the code to play', w / 2, 260);
    const img = await loadImage(qrPath);
    const size = 720, x = (w - size) / 2, y = 340;
    ctx.fillStyle = '#fff'; ctx.fillRect(x - 24, y - 24, size + 48, size + 48);
    ctx.drawImage(img, x, y, size, size);
    ctx.fillStyle = '#cbd5e1'; ctx.font = '22px sans-serif';
    ctx.fillText(url, w / 2, y + size + 100);
    fs.writeFileSync(cardPath, c.toBuffer('image/png'));
  } else {
    // No canvas: a large QR is still printable. Copy it as the card too.
    fs.copyFileSync(qrPath, cardPath);
  }
  fs.copyFileSync(qrPath, path.join(rootShare, 'qr.png'));
  fs.copyFileSync(cardPath, path.join(rootShare, 'qr-card.png'));
  console.log('wrote', qrPath, 'and', cardPath, 'for', url);
})().catch(err => { console.error(err); process.exit(1); });
