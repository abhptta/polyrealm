#!/usr/bin/env node
// Writes SUPABASE_URL and SUPABASE_ANON_KEY from the environment into
// js/config.js and adds the project origin to the CSP in index.html.
// Used by the Pages workflow (on the minified dist/web, or on web/).
// Locally: SUPABASE_URL=... SUPABASE_ANON_KEY=... node tools/apply-online.js [dir]
// Does nothing when the variables are empty, so guest-only builds stay clean.
'use strict';
const fs = require('fs');
const path = require('path');
const url = process.env.SUPABASE_URL || '';
const key = process.env.SUPABASE_ANON_KEY || '';
const target = path.resolve(process.argv[2] || path.join(__dirname, '../web'));
if (!url || !key) { console.log('No SUPABASE_URL / SUPABASE_ANON_KEY; leaving config empty.'); process.exit(0); }
let origin;
try { origin = new URL(url).origin; } catch (e) { console.error('SUPABASE_URL is not a valid URL'); process.exit(1); }
const cfg = path.join(target, 'js/config.js');
let c = fs.readFileSync(cfg, 'utf8');
const next = c
  .replace(/SUPABASE_URL:\s*(?:''|"")/, `SUPABASE_URL: ${JSON.stringify(url)}`)
  .replace(/SUPABASE_ANON_KEY:\s*(?:''|"")/, `SUPABASE_ANON_KEY: ${JSON.stringify(key)}`);
if (next === c) { console.error('Could not find empty SUPABASE_URL / SUPABASE_ANON_KEY placeholders in', cfg); process.exit(1); }
fs.writeFileSync(cfg, next);
const idx = path.join(target, 'index.html');
let h = fs.readFileSync(idx, 'utf8');
if (!h.includes(origin)) {
  const updated = h.replace(/connect-src\s+'self'/, `connect-src 'self' ${origin} ${origin.replace('https://', 'wss://')}`);
  if (updated === h) { console.error('Could not find connect-src in', idx); process.exit(1); }
  fs.writeFileSync(idx, updated);
}
console.log('Wrote Supabase origin', origin, 'into config and CSP at', target);
