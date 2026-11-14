// ==========================================
// 6b. ANIMATIONS (visual only: game state changes instantly)
// ==========================================
// Unit slides, attack lunges, damage numbers, capture pulses and the turn
// banner. All are skipped when the device asks for reduced motion.
const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const anims = [];
const ease = t => 1 - Math.pow(1 - t, 3);

function addAnim(a) {
  if (motionQuery.matches) return;
  anims.push({ ...a, start: performance.now() });
  requestRender();
}

function progress(a, now) {
  return Math.min(1, (now - a.start) / a.dur);
}

// True while any animation is running (keeps the render loop drawing)
function animating() {
  const now = performance.now();
  for (let i = anims.length - 1; i >= 0; i--) {
    if (now - anims[i].start > anims[i].dur) anims.splice(i, 1);
  }
  if (!anims.length && wasAnimating) { wasAnimating = false; requestRender(); } // final clean frame
  if (anims.length) wasAnimating = true;
  return anims.length > 0;
}
let wasAnimating = false;

function tileCenter(x, y) {
  const p = gridToScreen(x, y);
  return { x: p.x, y: p.y + tileYOffset(state.map[y][x]) };
}

function animateMove(unit, fromX, fromY) {
  addAnim({ kind: 'move', unitId: unit.id, from: tileCenter(fromX, fromY), dur: 220 });
}

function animateAttack(attacker, tx, ty, damage) {
  const from = tileCenter(attacker.x, attacker.y), to = tileCenter(tx, ty);
  addAnim({ kind: 'lunge', unitId: attacker.id, dx: (to.x - from.x) * 0.3, dy: (to.y - from.y) * 0.3, dur: 260 });
  addAnim({ kind: 'hit', at: to, dur: 420 });
  addAnim({ kind: 'damage', at: to, text: `-${damage}`, dur: 900 });
}

function animateCapture(x, y, color) {
  addAnim({ kind: 'capture', at: tileCenter(x, y), color, dur: 700 });
}

// Where a sliding unit should be drawn right now (null if it isn't moving)
function unitMoving(unit) {
  const a = anims.find(a => a.kind === 'move' && a.unitId === unit.id);
  if (!a) return null;
  const t = ease(progress(a, performance.now()));
  const to = tileCenter(unit.x, unit.y);
  return { x: a.from.x + (to.x - a.from.x) * t, y: a.from.y + (to.y - a.from.y) * t - Math.sin(t * Math.PI) * 6 };
}

// Forward-and-back offset while a unit attacks
function unitLunge(unit) {
  const a = anims.find(a => a.kind === 'lunge' && a.unitId === unit.id);
  if (!a) return { x: 0, y: 0 };
  const k = Math.sin(progress(a, performance.now()) * Math.PI);
  return { x: a.dx * k, y: a.dy * k };
}

function drawEffects() {
  const now = performance.now();
  anims.forEach(a => {
    const t = progress(a, now);
    if (a.kind === 'hit') {
      ctx.beginPath();
      ctx.arc(a.at.x, a.at.y - 12, 6 + t * 16, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(254, 202, 202, ${1 - t})`;
      ctx.lineWidth = 3 * (1 - t) + 0.5;
      ctx.stroke();
    } else if (a.kind === 'damage') {
      ctx.font = '800 14px -apple-system, Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = `rgba(0,0,0,${0.8 * (1 - t)})`;
      ctx.fillStyle = `rgba(252, 165, 165, ${1 - t})`;
      const y = a.at.y - 34 - ease(t) * 18;
      ctx.strokeText(a.text, a.at.x, y);
      ctx.fillText(a.text, a.at.x, y);
    } else if (a.kind === 'capture') {
      const s = 0.6 + ease(t) * 0.9;
      diamondPath(a.at.x, a.at.y, TILE_W * s, TILE_H * s);
      ctx.strokeStyle = hexToRgba(a.color, 1 - t);
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  });
}

function showTurnBanner(turn) {
  if (motionQuery.matches) { showToast(`Turn ${turn}`, 'turn'); return; }
  const el = document.getElementById('turn-banner');
  document.getElementById('turn-banner-num').textContent = turn;
  el.classList.remove('show');
  void el.offsetWidth; // restart the CSS animation
  el.classList.add('show');
}
