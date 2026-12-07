#!/usr/bin/env node
// Minify web/ into dist/web for deploy and for tests against the built site.
// Source files in web/ stay readable. Filenames and the folder layout are kept
// so the service worker cache list, the /polyrealm/ sub-path and apply-online.js
// still work on the output.
'use strict';
const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'web');
const DEST = path.join(ROOT, 'dist', 'web');
const BANNER = '/*! Copyright (c) 2026 PolyRealm. All rights reserved. */';
const HTML_BANNER = '<!--! Copyright (c) 2026 PolyRealm. All rights reserved. -->';
const VENDOR = path.join('vendor') + path.sep;

function walk(dir, acc = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p, acc);
    else acc.push(p);
  }
  return acc;
}

function bytesOf(root, filter) {
  let n = 0;
  for (const f of walk(root)) {
    if (filter && !filter(f)) continue;
    n += fs.statSync(f).size;
  }
  return n;
}

function minifyHtml(src) {
  let s = src.replace(/<!--([\s\S]*?)-->/g, (all, body) => (body.trimStart().startsWith('!') ? all : ''));
  s = s.replace(/>\s+</g, '><');
  s = s.replace(/^\s+|\s+$/g, '');
  if (!s.includes('Copyright (c) 2026 PolyRealm')) {
    if (s.startsWith('<!DOCTYPE html>') || s.startsWith('<!doctype html>')) {
      const end = s.indexOf('>') + 1;
      s = s.slice(0, end) + HTML_BANNER + s.slice(end);
    } else s = HTML_BANNER + s;
  }
  return s;
}

async function minifyAsset(file, loader) {
  const input = fs.readFileSync(file, 'utf8');
  const result = await esbuild.transform(input, {
    loader,
    minify: true,
    legalComments: 'inline',
    charset: 'utf8'
  });
  let out = result.code;
  if (!out.includes('Copyright (c) 2026 PolyRealm')) out = BANNER + '\n' + out;
  fs.writeFileSync(file, out);
}

async function main() {
  fs.rmSync(DEST, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(DEST), { recursive: true });
  fs.cpSync(SRC, DEST, { recursive: true });

  const files = walk(DEST);
  for (const file of files) {
    const rel = path.relative(DEST, file);
    const ext = path.extname(file);
    if (rel.startsWith(VENDOR) || rel.split(path.sep).includes('vendor')) continue;
    if (ext === '.js') await minifyAsset(file, 'js');
    else if (ext === '.css') await minifyAsset(file, 'css');
    else if (ext === '.html') fs.writeFileSync(file, minifyHtml(fs.readFileSync(file, 'utf8')));
  }

  const sourceBytes = bytesOf(SRC);
  const destBytes = bytesOf(DEST);
  const srcCode = bytesOf(SRC, f => ['.js', '.css', '.html'].includes(path.extname(f)) && !f.includes(`${path.sep}vendor${path.sep}`));
  const dstCode = bytesOf(DEST, f => ['.js', '.css', '.html'].includes(path.extname(f)) && !f.includes(`${path.sep}vendor${path.sep}`));
  const fmt = n => `${(n / 1024).toFixed(1)} KB`;
  console.log(`Built ${path.relative(ROOT, DEST)}`);
  console.log(`All files: ${fmt(sourceBytes)} source → ${fmt(destBytes)} minified`);
  console.log(`JS+CSS+HTML (excluding vendor): ${fmt(srcCode)} source → ${fmt(dstCode)} minified`);
}

main().catch(err => { console.error(err); process.exit(1); });
