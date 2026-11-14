// Where e2e tests write screenshots. By default a gitignored folder, so a test
// run never changes committed files. `npm run shots` points SHOTS_DIR at
// tests/screenshots/features to refresh the committed feature screenshots.
const fs = require('fs');
const path = require('path');

function shotsDir(sub = '') {
  const dir = process.env.SHOTS_DIR ? path.resolve(process.env.SHOTS_DIR) : path.resolve(__dirname, '../test-output/screenshots', sub);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}
module.exports = { shotsDir };
