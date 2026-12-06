#!/usr/bin/env node
// Writes SUPABASE_URL and SUPABASE_ANON_KEY from the environment into
// web/js/config.js and adds the project origin to the CSP in web/index.html.
// Used by the Pages workflow. Locally: SUPABASE_URL=... SUPABASE_ANON_KEY=... node tools/apply-online.js
// Does nothing when the variables are empty, so guest-only builds stay clean.
'use strict';
const fs = require('fs');
const path = require('path');
const url = process.env.SUPABASE_URL || '';
const key = process.env.SUPABASE_ANON_KEY || '';
const root = path.join(__dirname, '..');
if (!url || !key) { console.log('No SUPABASE_URL / SUPABASE_ANON_KEY; leaving config empty.'); process.exit(0); }
let origin;
try { origin = new URL(url).origin; } catch (e) { console.error('SUPABASE_URL is not a valid URL'); process.exit(1); }
const cfg = path.join(root, 'web/js/config.js');
let c = fs.readFileSync(cfg, 'utf8');
c = c.replace(/SUPABASE_URL: ''/, `SUPABASE_URL: ${JSON.stringify(url)}`);
c = c.replace(/SUPABASE_ANON_KEY: ''/, `SUPABASE_ANON_KEY: ${JSON.stringify(key)}`);
fs.writeFileSync(cfg, c);
const idx = path.join(root, 'web/index.html');
let h = fs.readFileSync(idx, 'utf8');
if (!h.includes(origin)) {
  h = h.replace("connect-src 'self'", `connect-src 'self' ${origin} ${origin.replace('https://', 'wss://')}`);
  fs.writeFileSync(idx, h);
}
console.log('Wrote Supabase origin', origin, 'into config and CSP.');
