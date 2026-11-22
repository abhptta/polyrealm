// ==========================================
// 0. ICON SET (one source for HTML and canvas)
// ==========================================
// Every icon is SVG path data on a 24x24 grid, drawn as a 2px round stroke.
// `fill: true` icons are also filled. HTML uses icon(name); the canvas uses
// drawIcon(), which turns the same path data into a Path2D.
const ICONS = {
  // Units
  warrior: { d: 'M20 4v3.5L10 17.5 6.5 14 16.5 4z M5 12.5l6.5 6.5 M7.5 16.5 4 20' },
  catapult: { d: 'M4 19.5h16 M7 19.5l3-6.5h4l3 6.5 M10.5 16.5 18.5 5 M18.5 5h-3 M18.5 5v3 M12 13 8.5 9.5' },
  archer: { d: 'M6 3.5c8 0 14.5 6.5 14.5 14.5 M6 3.5 20.5 18 M3.5 20.5 13 11 M13 11h-3.5 M13 11v3.5' },
  rider: { d: 'M8 21v-5.5C5.5 14 5 9.5 8 6.5L11.5 3l1 3.2 5 3 1.5 3.3-3 1.2-3-2V21 M12.6 8.6h.01' },
  knight: { d: 'M12 3l8 3v6c0 4.8-3.4 8.2-8 9-4.6-.8-8-4.2-8-9V6z M12 7.5v9 M8 11h8' },
  spartan: { d: 'M6.5 21v-8a5.5 5.5 0 0 1 11 0v8h-3.5v-5.5h-4V21z M4.5 9C6.5 3 15 1.8 19.5 6.5' },
  dragon: { d: 'M12 20c-1.5-2-2-4-1.5-6.5L4 9.5l5 .5L5.5 4.5 11 8l1-4 1 4 5.5-3.5L15 10l5-.5-6.5 4c.5 2.5 0 4.5-1.5 6.5z' },
  spearman: { d: 'M4.5 20.5 18 7 M15 4h5v5 M14.5 9.5l-4.5-1.5 M8.5 13l-1.5-4.5 M6 21.5l-3-3' },
  swordsman: { d: 'M18 2.5v12 M15.5 14.5h5 M18 14.5v4 M16.5 21h3 M3.5 6l5-2 5 2v5.5c0 4-2.4 6.8-5 8.5-2.6-1.7-5-4.5-5-8.5z M8.5 7.5v9' },
  axeman: { d: 'M12 3v18 M12 5.5C9 3.5 5.5 4 4 7c2 1 2.5 3 1.5 5.5 2.5.5 5-.5 6.5-2.5 M12 5.5c3-2 6.5-1.5 8 1.5-2 1-2.5 3-1.5 5.5-2.5.5-5-.5-6.5-2.5' },
  berserker: { d: 'M6 13.5a6 6 0 0 1 12 0V17H6z M6.5 11C3.5 10.5 2.5 7 3 4c1 3 2.5 4.5 4.5 5 M17.5 11c3-.5 4-4 3.5-7-1 3-2.5 4.5-4.5 5 M9 17v4 M15 17v4 M9.5 14h1.5 M13 14h1.5' },
  // Realm crests
  blossom: { d: 'M12 9.5c-1-3.5 0-6 0-6s1 2.5 0 6 M12 9.5c-2.8-2.3-5.5-2-5.5-2s.8 2.6 4 3.8 M12 9.5c2.8-2.3 5.5-2 5.5-2s-.8 2.6-4 3.8 M10.5 11.3c-2.6 1.4-3.6 4.5-3.6 4.5s2.7.2 4.6-2.2 M13.5 11.3c2.6 1.4 3.6 4.5 3.6 4.5s-2.7.2-4.6-2.2 M12 12.5v8.5' },
  lotus: { d: 'M12 18c-2.5-2-3.5-5-2.5-9 1.5 1 2.5 2.3 2.5 4 0-1.7 1-3 2.5-4 1 4 0 7-2.5 9z M12 18c-4 .5-7-1.5-8.5-5 2.5-.5 4.5.5 5.5 2 M12 18c4 .5 7-1.5 8.5-5-2.5-.5-4.5.5-5.5 2 M4 20.5h16' },
  jade: { d: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0z M12 3v6 M12 15v6' },
  wings: { d: 'M12 8v11 M9.5 19.5h5 M12 9C9 5 5 4.5 2.5 6c2 .5 3 1.5 3.5 3-1.5 0-2.5.8-3 2 2-.3 3.5 0 5 1 1.3-1 2.7-1.8 4-3z M12 9c3-4 7-4.5 9.5-3-2 .5-3 1.5-3.5 3 1.5 0 2.5.8 3 2-2-.3-3.5 0-5 1-1.3-1-2.7-1.8-4-3z' },
  // Buildings & resources
  anchor: { d: 'M12 7.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4z M12 7.5V21 M8 11h8 M4.5 14.5a7.5 7.5 0 0 0 15 0 M4.5 14.5l-1.5 1.5 M19.5 14.5l1.5 1.5' },
  warship: { d: 'M3 16h18l-2.5 4h-13z M12 16V3 M12 4l6 9h-6 M12 6l-4.5 7H12' },
  fish: { d: 'M3 12c3-4.5 8-5.5 12-3l4-3v12l-4-3c-4 2.5-9 1.5-12-3z M14.5 11h.01' },
  castle: { d: 'M4 21V9h3v2.5h3V9h4v2.5h3V9h3v12z M10 21v-4a2 2 0 0 1 4 0v4' },
  crown: { d: 'M3.5 18 5 7l4.5 5L12 5l2.5 7L19 7l1.5 11z M4 21h16', fill: true },
  ruins: { d: 'M3.5 20.5h17 M6 20.5V9.5 M10.5 20.5V9.5 M4.5 9.5h7.5 M15 20.5v-5 M19 20.5v-8.5 M13.5 15.5h3' },
  village: { d: 'M3 11.5 12 4l9 7.5 M5.5 10v10h13V10 M10 20v-5h4v5' },
  gold: { d: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0z' },
  turn: { d: 'M6 3h12 M6 21h12 M7.5 3c0 5 9 5 9 9s-9 4-9 9 M16.5 3c0 5-9 5-9 9s9 4 9 9' },
  farm: { d: 'M12 21V8 M12 8c-2-1.5-2-4 0-5.5 2 1.5 2 4 0 5.5z M12 13c-3 0-4.5-2-4.5-4.5 2.5 0 4.5 1.5 4.5 4.5z M12 13c3 0 4.5-2 4.5-4.5-2.5 0-4.5 1.5-4.5 4.5z M12 18c-3 0-4.5-2-4.5-4.5 2.5 0 4.5 1.5 4.5 4.5z M12 18c3 0 4.5-2 4.5-4.5-2.5 0-4.5 1.5-4.5 4.5z' },
  axe: { d: 'M13 4.5 19.5 11c-2 2-4.5 2-6.5 0L11 9c0-1.8.8-3.3 2-4.5z M12 10l-8 8 2 2 8-8' },
  pick: { d: 'M3 10.5C6.5 5 17.5 5 21 10.5 M12 6.5V21' },
  mountain: { d: 'M2.5 20 9 8.5l4 6.5 3-4.5 5.5 9.5z' },
  tree: { d: 'M12 3l6 10H6z M12 13v7' },
  water: { d: 'M3 9c3-2 6 2 9 0s6 2 9 0 M3 15c3-2 6 2 9 0s6 2 9 0' },
  flag: { d: 'M5.5 21V3.5 M5.5 4H18l-3 4.5 3 4.5H5.5' },
  // Stats
  heart: { d: 'M12 20s-8-4.8-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.2 12 20 12 20z' },
  shield: { d: 'M12 3l8 3v6c0 4.8-3.4 8.2-8 9-4.6-.8-8-4.2-8-9V6z' },
  range: { d: 'M3 12h2.5 M8.5 12H11 M14 12h3.5 M17 7.5l4.5 4.5-4.5 4.5' },
  fire: { d: 'M12 21c-3.8 0-6.5-2.6-6.5-6 0-3.5 3-5.5 3.5-9 2 1.5 3 3 3 5 1-1 1.5-2.2 1.5-3.5 2.5 2 4.5 4.6 4.5 7.5 0 3.4-2.5 6-6 6z' },
  lock: { d: 'M6 11h12v9H6z M8.5 11V8a3.5 3.5 0 0 1 7 0v3' },
  star: { d: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8 6.8 19.6l1-5.8L3.5 9.7l5.9-.8z' },
  // UI actions
  research: { d: 'M9.5 3h5 M10.5 3v6L5 19.5c-.5 1 .2 1.5 1 1.5h12c.8 0 1.5-.5 1-1.5L13.5 9V3 M7.5 15h9' },
  codex: { d: 'M4 5.5C6.5 4 9.5 4 12 6c2.5-2 5.5-2 8-.5V19c-2.5-1.5-5.5-1.5-8 .5-2.5-2-5.5-2-8-.5z M12 6v13.5' },
  next: { d: 'M5 5.5l8 6.5-8 6.5z M17 5.5v13' },
  settings: { d: 'M4 7h9 M17 7h3 M15 5v4 M4 17h3 M11 17h9 M9 15v4' },
  endTurn: { d: 'M4 12h14 M13 6l6 6-6 6' },
  menu: { d: 'M4 7h16 M4 12h16 M4 17h16' },
  feedback: { d: 'M4 5h16v11h-9l-5 4v-4H4z M8 9.5h8 M8 12.5h5' },
  target: { d: 'M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0z M12 2v4 M12 18v4 M2 12h4 M18 12h4' },
  close: { d: 'M6 6l12 12 M18 6 6 18' },
  play: { d: 'M7 4.5 19 12 7 19.5z', fill: true },
  trophy: { d: 'M8 4h8v5a4 4 0 0 1-8 0z M8 6H4.5c0 3 1.5 4.5 3.5 4.5 M16 6h3.5c0 3-1.5 4.5-3.5 4.5 M12 13v4 M9 20.5h6 M9.5 17h5v3.5h-5z' },
  skull: { d: 'M12 3c-4.7 0-8 3-8 7.2 0 2.6 1.4 4 3 5V19h10v-3.8c1.6-1 3-2.4 3-5C20 6 16.7 3 12 3z M9 10.5h.01 M15 10.5h.01 M10.5 19v-2.5 M13.5 19v-2.5' },
  eye: { d: 'M2.5 12C5 7.5 8.3 5.5 12 5.5s7 2 9.5 6.5c-2.5 4.5-5.8 6.5-9.5 6.5S5 16.5 2.5 12z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z' },
  map: { d: 'M3 6l6-2.5 6 2.5 6-2.5v14.5l-6 2.5-6-2.5-6 2.5z M9 3.5V18 M15 6v14.5' }
};

const UNIT_ICON = { warrior: 'warrior', archer: 'archer', rider: 'rider', knight: 'knight', spartan: 'spartan', dragon: 'dragon', catapult: 'catapult', warship: 'warship', spearman: 'spearman', swordsman: 'swordsman', axeman: 'axeman', berserker: 'berserker' };

// HTML: <svg> markup for an icon (inherits the text colour)
function icon(name, cls = '') {
  const i = ICONS[name];
  return `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true" fill="${i.fill ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${i.d}"/></svg>`;
}

// Canvas: draw an icon centred on (x, y) at `size` px
const iconPaths = {};
function drawIcon(name, x, y, size, color) {
  const i = ICONS[name];
  const p = iconPaths[name] || (iconPaths[name] = new Path2D(i.d));
  const s = size / 24;
  ctx.save();
  ctx.translate(x - size / 2, y - size / 2);
  ctx.scale(s, s);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (i.fill) ctx.fill(p);
  ctx.stroke(p);
  ctx.restore();
}

// Swap <i data-icon="name"> placeholders in the HTML for real SVG icons
document.querySelectorAll('i[data-icon]').forEach(el => {
  el.outerHTML = icon(el.dataset.icon, el.className);
});
