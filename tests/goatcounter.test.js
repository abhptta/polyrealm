// GoatCounter is off by default, and a set site code only injects their script.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const src = fs.readFileSync(path.join(__dirname, '../web/js/config.js'), 'utf8');
const start = src.indexOf('function loadGoatCounter');
assert.ok(start >= 0, 'loadGoatCounter must live in config.js');
const end = src.indexOf('\nif (typeof document', start);
const fnSrc = src.slice(start, end);
const sandbox = { loadGoatCounter: null };
vm.runInNewContext(fnSrc + '\nthis.loadGoatCounter = loadGoatCounter;', sandbox);
const loadGoatCounter = sandbox.loadGoatCounter;

function fakeDoc() {
  const nodes = [];
  const node = () => ({ tagName: 'script', async: false, src: '', onerror: null, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } });
  return {
    nodes,
    createElement() { return node(); },
    head: { appendChild(n) { nodes.push(n); return n; } }
  };
}

test('GOATCOUNTER_CODE is empty in the source config', () => {
  assert.match(src, /GOATCOUNTER_CODE:\s*''/);
});

test('loadGoatCounter does nothing when the code is empty or invalid', () => {
  for (const code of ['', '  ', null, undefined, 'https://evil.example', 'no spaces', 'a/b', 'x'.repeat(80)]) {
    const doc = fakeDoc();
    loadGoatCounter(doc, code);
    assert.deepEqual(doc.nodes, [], String(code));
  }
});

test('loadGoatCounter injects the official GoatCounter script for a valid site code', () => {
  const doc = fakeDoc();
  loadGoatCounter(doc, 'polyrealm');
  assert.equal(doc.nodes.length, 1);
  const s = doc.nodes[0];
  assert.equal(s.async, true);
  assert.equal(s.src, 'https://gc.zgo.at/count.js');
  assert.equal(s.attrs['data-goatcounter'], 'https://polyrealm.goatcounter.com/count');
  assert.equal(typeof s.onerror, 'function');
  // onerror must be silent
  s.onerror();
});

test('loadGoatCounter failures stay silent', () => {
  const doc = {
    createElement() { throw new Error('should be caught'); },
    head: { appendChild() {} }
  };
  assert.doesNotThrow(() => loadGoatCounter(doc, 'polyrealm'));
});
