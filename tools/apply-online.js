#!/usr/bin/env node
// Writes optional deploy-time values from the environment into js/config.js
// and the page CSP: SUPABASE_URL, SUPABASE_ANON_KEY, and GOATCOUNTER_CODE.
// Used by the Pages workflow (on the minified dist/web, or on web/).
// Locally: SUPABASE_URL=... SUPABASE_ANON_KEY=... GOATCOUNTER_CODE=... node tools/apply-online.js [dir]
// Does nothing when the variables are empty, so guest-only builds stay clean.
'use strict';
const fs = require('fs');
const path = require('path');
const url = process.env.SUPABASE_URL || '';
const key = process.env.SUPABASE_ANON_KEY || '';
const goat = (process.env.GOATCOUNTER_CODE || '').trim();
const target = path.resolve(process.argv[2] || path.join(__dirname, '../web'));

if (!url && !key && !goat) {
  console.log('No SUPABASE_URL / SUPABASE_ANON_KEY / GOATCOUNTER_CODE; leaving config empty.');
  process.exit(0);
}

function patchPlaceholder(file, re, replacement, label) {
  const c = fs.readFileSync(file, 'utf8');
  const next = c.replace(re, replacement);
  if (next === c) {
    console.error('Could not find empty', label, 'placeholder in', file);
    process.exit(1);
  }
  fs.writeFileSync(file, next);
}

function addCspSource(file, directive, token) {
  let h = fs.readFileSync(file, 'utf8');
  if (!h.includes('Content-Security-Policy')) return false;
  const re = new RegExp(directive + "\\s+'self'([^;]*)");
  const m = h.match(re);
  if (!m) {
    console.error('Could not find', directive, 'in', file);
    process.exit(1);
  }
  if (m[1].includes(token)) return true;
  const updated = h.replace(re, `${directive} 'self' ${token}$1`);
  fs.writeFileSync(file, updated);
  return true;
}

const cfg = path.join(target, 'js/config.js');

if (url || key) {
  if (!url || !key) {
    console.error('SUPABASE_URL and SUPABASE_ANON_KEY must both be set');
    process.exit(1);
  }
  let origin;
  try { origin = new URL(url).origin; } catch (e) {
    console.error('SUPABASE_URL is not a valid URL');
    process.exit(1);
  }
  let c = fs.readFileSync(cfg, 'utf8');
  const next = c
    .replace(/SUPABASE_URL:\s*(?:''|"")/, `SUPABASE_URL: ${JSON.stringify(url)}`)
    .replace(/SUPABASE_ANON_KEY:\s*(?:''|"")/, `SUPABASE_ANON_KEY: ${JSON.stringify(key)}`);
  if (next === c) {
    console.error('Could not find empty SUPABASE_URL / SUPABASE_ANON_KEY placeholders in', cfg);
    process.exit(1);
  }
  fs.writeFileSync(cfg, next);
  const idx = path.join(target, 'index.html');
  let h = fs.readFileSync(idx, 'utf8');
  if (!h.includes(origin)) {
    const updated = h.replace(/connect-src\s+'self'/, `connect-src 'self' ${origin} ${origin.replace('https://', 'wss://')}`);
    if (updated === h) { console.error('Could not find connect-src in', idx); process.exit(1); }
    fs.writeFileSync(idx, updated);
  }
  console.log('Wrote Supabase origin', origin, 'into config and CSP at', target);
}

if (goat) {
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(goat)) {
    console.error('GOATCOUNTER_CODE must be a site code (letters, numbers, hyphens), not a URL');
    process.exit(1);
  }
  patchPlaceholder(cfg, /GOATCOUNTER_CODE:\s*(?:''|"")/, `GOATCOUNTER_CODE: ${JSON.stringify(goat)}`, 'GOATCOUNTER_CODE');
  const countOrigin = `https://${goat}.goatcounter.com`;
  const scriptOrigin = 'https://gc.zgo.at';
  const idx = path.join(target, 'index.html');
  if (fs.existsSync(idx) && fs.readFileSync(idx, 'utf8').includes('Content-Security-Policy')) {
    addCspSource(idx, 'script-src', scriptOrigin);
    addCspSource(idx, 'connect-src', countOrigin);
    addCspSource(idx, 'img-src', countOrigin);
  }
  console.log('Wrote GoatCounter site', goat, 'into config and CSP at', target);
}
