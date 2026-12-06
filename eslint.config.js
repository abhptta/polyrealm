// ESLint (flat config). The game is classic <script> files that share globals,
// so every top-level name declared in web/js is registered as a global here:
// a typo or a use of an undeclared name still fails `npm run lint`.
const fs = require('fs');
const path = require('path');
const globals = require('globals');
const js = require('@eslint/js');

const dir = path.join(__dirname, 'web/js');
const shared = {};
for (const f of fs.readdirSync(dir)) {
  const src = fs.readFileSync(path.join(dir, f), 'utf8');
  for (const m of src.matchAll(/^(?:async\s+)?(?:function\s+|const\s+|let\s+|var\s+)([A-Za-z_$][\w$]*)/gm)) shared[m[1]] = 'writable';
}

module.exports = [
  { ignores: ['node_modules/', 'dist/', 'ios/', 'reference/', 'tests/screenshots/', 'web/vendor/'] },
  js.configs.recommended,
  {
    files: ['web/**/*.js'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'script', globals: { ...globals.browser, ...shared } },
    rules: {
      'no-unused-vars': ['error', { vars: 'local', args: 'none', caughtErrors: 'none' }],
      'no-redeclare': ['error', { builtinGlobals: false }],
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'prefer-const': 'error',
      'no-var': 'error'
    }
  },
  {
    files: ['tests/**/*.js', 'tools/**/*.js', 'eslint.config.js'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'commonjs', globals: { ...globals.node } },
    rules: { 'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }] }
  },
  {
    // Code passed to page.evaluate runs in the browser and uses the game's globals
    files: ['tests/**/*.js', 'tools/**/*.js'],
    languageOptions: { globals: { ...globals.browser, ...shared } }
  }
];
