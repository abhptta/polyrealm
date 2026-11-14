// Renders design/icon.svg into every app icon and the splash screen.
// Run: node tools/make-icons.js   (needs Google Chrome, like npm test)
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const CHROME = process.env.CHROME_PATH || ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => fs.existsSync(p));
const svg = fs.readFileSync(path.join(root, 'design/icon.svg'), 'utf8');
const art = svg.match(/<g id="art">[\s\S]*?<\/g>\s*<\/svg>/)[0].replace('</svg>', '');
const defs = svg.match(/<defs>[\s\S]*?<\/defs>/)[0];

// iOS 18 appearances: dark = art on a dark background, tinted = greyscale art on black
const variants = {
  light: svg,
  dark: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">${defs}<rect width="1024" height="1024" fill="#000"/>${art}</svg>`,
  tinted: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">${defs}<filter id="g"><feColorMatrix type="saturate" values="0"/></filter><rect width="1024" height="1024" fill="#000"/><g filter="url(#g)">${art}</g></svg>`
};

const splash = (size) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">
  ${defs}
  <rect width="${size}" height="${size}" fill="url(#bg)"/>
  <rect width="${size}" height="${size}" fill="url(#glow)"/>
  <g transform="translate(${size / 2 - 450} ${size / 2 - 560}) scale(0.88)">${art}</g>
  <text x="${size / 2}" y="${size / 2 + 360}" text-anchor="middle" font-family="-apple-system, Helvetica, Arial, sans-serif" font-weight="800" font-size="150" fill="#eef2f7" letter-spacing="-3">PolyRealm</text>
  <text x="${size / 2}" y="${size / 2 + 450}" text-anchor="middle" font-family="-apple-system, Helvetica, Arial, sans-serif" font-weight="500" font-size="60" fill="#a3adbf">2.5D realm strategy</text>
</svg>`;

async function render(page, markup, size, out) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0">${markup.replace(/width="\d+" height="\d+"/, `width="${size}" height="${size}"`)}</body></html>`);
  await page.screenshot({ path: out, omitBackground: false });
  console.log('wrote', path.relative(root, out));
}

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  const iconSet = path.join(root, 'ios/App/App/Assets.xcassets/AppIcon.appiconset');
  await render(page, variants.light, 1024, path.join(iconSet, 'AppIcon-512@2x.png'));
  await render(page, variants.dark, 1024, path.join(iconSet, 'AppIcon-Dark-1024.png'));
  await render(page, variants.tinted, 1024, path.join(iconSet, 'AppIcon-Tinted-1024.png'));
  fs.writeFileSync(path.join(iconSet, 'Contents.json'), JSON.stringify({
    images: [
      { filename: 'AppIcon-512@2x.png', idiom: 'universal', platform: 'ios', size: '1024x1024' },
      { appearances: [{ appearance: 'luminosity', value: 'dark' }], filename: 'AppIcon-Dark-1024.png', idiom: 'universal', platform: 'ios', size: '1024x1024' },
      { appearances: [{ appearance: 'luminosity', value: 'tinted' }], filename: 'AppIcon-Tinted-1024.png', idiom: 'universal', platform: 'ios', size: '1024x1024' }
    ],
    info: { author: 'xcode', version: 1 }
  }, null, 2) + '\n');
  // Web / home-screen icons
  for (const [size, name] of [[1024, 'icon.png'], [512, 'icon-512.png'], [192, 'icon-192.png'], [180, 'apple-touch-icon.png']]) {
    await render(page, variants.light, size, path.join(root, 'web', name));
  }
  // Splash (Capacitor's LaunchScreen uses Splash.imageset at 1x/2x/3x, aspect-fill)
  const splashSet = path.join(root, 'ios/App/App/Assets.xcassets/Splash.imageset');
  for (const f of ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png']) {
    await render(page, splash(2732), 2732, path.join(splashSet, f));
  }
  await browser.close();
})();
