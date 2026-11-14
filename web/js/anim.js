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

// Spartan shield bash: hard shove, a bright shield arc and a shockwave at the target
function animateBash(attacker, tx, ty, damage) {
  const from = tileCenter(attacker.x, attacker.y), to = tileCenter(tx, ty);
  addAnim({ kind: 'lunge', unitId: attacker.id, dx: (to.x - from.x) * 0.45, dy: (to.y - from.y) * 0.45, dur: 300 });
  addAnim({ kind: 'bash', at: to, angle: Math.atan2(to.y - from.y, to.x - from.x), dur: 480 });
  addAnim({ kind: 'damage', at: to, text: `-${damage}`, dur: 900 });
}

// Dragon fire breath: a stream of flame to the target, then fire on it and on every splashed tile
function animateFireBreath(attacker, tx, ty, damage, splash) {
  const from = tileCenter(attacker.x, attacker.y), to = tileCenter(tx, ty);
  addAnim({ kind: 'lunge', unitId: attacker.id, dx: (to.x - from.x) * 0.12, dy: (to.y - from.y) * 0.12, dur: 520 });
  addAnim({ kind: 'breath', from: { x: from.x + 10, y: from.y - DRAGON_HOVER - 18 }, to: { x: to.x, y: to.y - 12 }, dur: 560 });
  addAnim({ kind: 'burn', at: to, delay: 0.35, dur: 950 });
  addAnim({ kind: 'damage', at: to, text: `-${damage}`, dur: 1000 });
  splash.forEach(s => {
    const at = tileCenter(s.x, s.y);
    addAnim({ kind: 'burn', at, delay: 0.45, dur: 950 });
    addAnim({ kind: 'damage', at, text: `-${s.dmg}`, dur: 1000 });
  });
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
    } else if (a.kind === 'bash') {
      // Shield arc facing the attacker + three shock lines
      const k = 1 - t;
      ctx.save();
      ctx.translate(a.at.x, a.at.y - 12);
      ctx.rotate(a.angle + Math.PI);
      ctx.beginPath();
      ctx.arc(0, 0, 10 + ease(t) * 10, -0.9, 0.9);
      ctx.strokeStyle = `rgba(253, 230, 138, ${k})`;
      ctx.lineWidth = 5 * k + 1;
      ctx.stroke();
      ctx.strokeStyle = `rgba(255, 255, 255, ${k * 0.9})`;
      ctx.lineWidth = 2;
      [-0.5, 0, 0.5].forEach(r => {
        const d0 = 16 + ease(t) * 8, d1 = d0 + 8;
        ctx.beginPath();
        ctx.moveTo(-Math.cos(r) * d0, Math.sin(r) * d0);
        ctx.lineTo(-Math.cos(r) * d1, Math.sin(r) * d1);
        ctx.stroke();
      });
      ctx.restore();
    } else if (a.kind === 'breath') {
      // Flame blobs travel from the mouth to the target, growing and cooling from yellow to red
      for (let i = 0; i < 14; i++) {
        const p = t * 1.4 - i * 0.06;
        if (p < 0 || p > 1) continue;
        const wob = Math.sin((i * 1.7 + t * 9)) * 4 * p;
        const x = a.from.x + (a.to.x - a.from.x) * p, y = a.from.y + (a.to.y - a.from.y) * p + wob;
        const r = 3 + p * 7;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(255, 247, 200, ${0.95 * (1 - p * 0.4)})`);
        g.addColorStop(0.45, `rgba(251, 146, 60, ${0.85 * (1 - p * 0.3)})`);
        g.addColorStop(1, 'rgba(220, 38, 38, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (a.kind === 'burn') {
      const p = (t - (a.delay || 0)) / (1 - (a.delay || 0));
      if (p > 0) {
        const k = 1 - p;
        diamondPath(a.at.x, a.at.y, TILE_W * 0.8, TILE_H * 0.8);
        ctx.fillStyle = `rgba(249, 115, 22, ${0.35 * k})`;
        ctx.fill();
        for (let i = 0; i < 5; i++) {
          const fx = a.at.x + (i - 2) * 7, h = (10 + (i % 2) * 6) * (0.6 + Math.sin(p * 12 + i) * 0.2) * k + 2;
          ctx.beginPath();
          ctx.moveTo(fx - 4, a.at.y);
          ctx.quadraticCurveTo(fx - 3, a.at.y - h * 0.6, fx, a.at.y - h);
          ctx.quadraticCurveTo(fx + 3, a.at.y - h * 0.6, fx + 4, a.at.y);
          ctx.closePath();
          ctx.fillStyle = i % 2 ? `rgba(253, 224, 71, ${k})` : `rgba(249, 115, 22, ${k})`;
          ctx.fill();
        }
      }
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
