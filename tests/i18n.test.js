'use strict';
// Every UI string key exists in German and English; German uses Swiss spelling
// (ss, never ß); no leftover hardcoded player-facing phrases in the game JS.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'web/js/i18n.js'), 'utf8');
const ctx = {
  LANGS: null, STRINGS: null, prefs: { lang: 'de', langChosen: true },
  document: { documentElement: { lang: '' }, querySelectorAll: () => [] }
};
vm.runInNewContext(src + '\nthis.t = t; this.STRINGS = STRINGS; this.LANGS = LANGS; this.setLang = setLang; this.currentLang = currentLang;', ctx);

function keysOf(lang) {
  return Object.keys(ctx.STRINGS[lang]).sort();
}

test('German and English have the same keys', () => {
  const de = keysOf('de'), en = keysOf('en');
  assert.deepEqual(de, en);
  assert.ok(de.length > 200, 'expected a full string table, got ' + de.length);
});

test('every value is a non-empty string and German has no ß', () => {
  for (const key of keysOf('de')) {
    assert.equal(typeof ctx.STRINGS.de[key], 'string', key + ' de');
    assert.equal(typeof ctx.STRINGS.en[key], 'string', key + ' en');
    assert.ok(ctx.STRINGS.de[key].length, key + ' de empty');
    assert.ok(ctx.STRINGS.en[key].length, key + ' en empty');
    assert.equal(ctx.STRINGS.de[key].includes('ß'), false, 'Swiss spelling: ss not ß in ' + key);
  }
});

test('t() substitutes placeholders and defaults to German', () => {
  ctx.prefs.lang = 'de';
  assert.equal(ctx.currentLang(), 'de');
  const sample = keysOf('de').find(k => ctx.STRINGS.de[k].includes('{n}'));
  assert.ok(sample);
  assert.equal(ctx.t(sample, { n: 7 }).includes('{n}'), false);
  assert.ok(ctx.t(sample, { n: 7 }).includes('7'));
  assert.equal(ctx.t('___missing___'), '___missing___');
});

test('every data-i18n key in the markup exists in the table', () => {
  const html = fs.readFileSync(path.join(root, 'web/index.html'), 'utf8');
  const keys = [...html.matchAll(/data-i18n(?:-html|-attr)?="([^"]+)"/g)].map(m => m[1]);
  // data-i18n-attr is a second attribute; collect data-i18n="key"
  const used = [...html.matchAll(/data-i18n="([^"]+)"/g), ...html.matchAll(/data-i18n-html="([^"]+)"/g)].map(m => m[1]);
  const missing = used.filter(k => !ctx.STRINGS.de[k]);
  assert.deepEqual(missing, []);
  assert.ok(used.length > 20, 'expected data-i18n bindings, got ' + used.length);
  void keys;
});

test('no leftover hardcoded UI phrases in game scripts', () => {
  const skip = new Set(['i18n.js', 'config.js', 'tips.js', 'tutorial.js', 'achievements.js']);
  const denylist = [
    'Found City', 'Capture City', 'New City established',
    'Could not save the game', 'All units have acted',
    'has been eliminated!', 'Achievement:',
    'Your score:', 'Add to Home Screen',
    'Research for ', 'Needs ', 'Build a Harbour on water',
    'Under siege: an enemy', 'Capture available next turn',
    'Army at its limit', 'Welcome back — turn',
    'Trained ', 'Choose a reward',
    'ready to act', 'gold (now', 'Select a unit or city'
  ];
  const hits = [];
  for (const name of fs.readdirSync(path.join(root, 'web/js'))) {
    if (!name.endsWith('.js') || skip.has(name)) continue;
    const text = fs.readFileSync(path.join(root, 'web/js', name), 'utf8');
    const lines = text.split('\n');
    lines.forEach((line, i) => {
      const trim = line.trim();
      if (trim.startsWith('//') || trim.startsWith('*')) return;
      for (const ph of denylist) {
        if (line.includes(ph)) hits.push(`${name}:${i + 1}: ${ph}`);
      }
    });
  }
  assert.deepEqual(hits, []);
});
