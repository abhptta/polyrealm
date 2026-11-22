// ==========================================
// 6b. ANIMATIONS (visual only: game state changes instantly)
// ==========================================
// Unit slides, attack lunges, damage numbers, capture pulses and the turn
// banner. All are skipped when the device asks for reduced motion.
const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const anims = [];
const ease = t => 1 - Math.pow(1 - t, 3);

// Effects (and their sounds) only play where the viewing player can see
const seenByViewer = (...pts) => pts.some(p => canSee(me(), p.x, p.y));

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
  if (!seenByViewer(unit, { x: fromX, y: fromY })) return;
  if (unit.owner === me()) sfx('move');
  addAnim({ kind: 'move', unitId: unit.id, from: tileCenter(fromX, fromY), dur: 220 });
}

function animateAttack(attacker, tx, ty, damage) {
  if (!seenByViewer(attacker, { x: tx, y: ty })) return;
  sfx('attack');
  const from = tileCenter(attacker.x, attacker.y), to = tileCenter(tx, ty);
  addAnim({ kind: 'lunge', unitId: attacker.id, dx: (to.x - from.x) * 0.3, dy: (to.y - from.y) * 0.3, dur: 260 });
  addAnim({ kind: 'hit', at: to, dur: 420 });
  addAnim({ kind: 'damage', at: to, text: `-${damage}`, dur: 900 });
}

// Spartan shield bash: hard shove, a bright shield arc and a shockwave at the target
function animateBash(attacker, tx, ty, damage) {
  if (!seenByViewer(attacker, { x: tx, y: ty })) return;
  sfx('bash');
  const from = tileCenter(attacker.x, attacker.y), to = tileCenter(tx, ty);
  addAnim({ kind: 'lunge', unitId: attacker.id, dx: (to.x - from.x) * 0.45, dy: (to.y - from.y) * 0.45, dur: 300 });
  addAnim({ kind: 'bash', at: to, angle: Math.atan2(to.y - from.y, to.x - from.x), dur: 480 });
  addAnim({ kind: 'damage', at: to, text: `-${damage}`, dur: 900 });
}

// Dragon fire breath: a stream of flame to the target, then fire on it and on every splashed tile
function animateFireBreath(attacker, tx, ty, damage, splash) {
  if (!seenByViewer(attacker, { x: tx, y: ty })) return;
  sfx('fire');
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

// Catapult: a stone flies in a high arc, then a dust burst where it lands
function animateSiege(attacker, tx, ty, damage) {
  if (!seenByViewer(attacker, { x: tx, y: ty })) return;
  sfx('siege');
  const from = tileCenter(attacker.x, attacker.y), to = tileCenter(tx, ty);
  addAnim({ kind: 'lunge', unitId: attacker.id, dx: (to.x - from.x) * 0.05 + 3, dy: (to.y - from.y) * 0.05, dur: 380 });
  addAnim({ kind: 'stone', from: { x: from.x, y: from.y - 26 }, to: { x: to.x, y: to.y - 10 }, dur: 520 });
  addAnim({ kind: 'dust', at: to, dur: 900, delay: 0.55 });
  addAnim({ kind: 'damage', at: to, text: `-${damage}`, dur: 1100, delay: 0.45 });
}

// A city levels up: golden rays rise from it with a "Level n" banner
function animateLevelUp(city) {
  if (!seenByViewer(city)) return;
  if (city.owner === me()) sfx('levelup');
  addAnim({ kind: 'levelup', at: tileCenter(city.x, city.y), text: `Level ${city.level}`, dur: 1600 });
}

// A unit is promoted to Veteran: gold chevrons climb out of it in a ring burst, with a banner
// (several at once, as on a battlefield, rise one after another: order 0, 1, 2...)
function animatePromotion(unit, order = 0) {
  if (!seenByViewer(unit)) return;
  if (unit.owner === me() && !order) sfx('levelup');
  const wait = order * 260, dur = 1500 + wait;
  addAnim({ kind: 'promote', at: tileCenter(unit.x, unit.y), dur, delay: wait / dur });
}

function animateCapture(x, y, color) {
  if (!seenByViewer({ x, y })) return;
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
    let t = progress(a, now);
    if (a.delay) { if (t < a.delay) return; t = (t - a.delay) / (1 - a.delay); }
    if (a.kind === 'stone') {
      const x = a.from.x + (a.to.x - a.from.x) * t, y = a.from.y + (a.to.y - a.from.y) * t - Math.sin(t * Math.PI) * 60;
      ctx.beginPath(); ctx.ellipse(a.to.x + (x - a.to.x) * 0.2, a.to.y + 2, 4 * t, 2 * t, 0, 0, Math.PI * 2); ctx.fillStyle = `rgba(0,0,0,${0.3 * t})`; ctx.fill();
      // Short dusty trail behind the stone
      for (let i = 1; i <= 4; i++) {
        const tt = Math.max(0, t - i * 0.05);
        const tx = a.from.x + (a.to.x - a.from.x) * tt, ty = a.from.y + (a.to.y - a.from.y) * tt - Math.sin(tt * Math.PI) * 60;
        ctx.beginPath(); ctx.arc(tx, ty, 5 - i, 0, Math.PI * 2); ctx.fillStyle = `rgba(214, 196, 160, ${0.5 - i * 0.1})`; ctx.fill();
      }
      ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fillStyle = '#57534e'; ctx.fill();
      ctx.strokeStyle = '#1c1917'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.beginPath(); ctx.arc(x - 2, y - 2, 2, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fill();
      return;
    }
    if (a.kind === 'dust') {
      const k = 1 - t;
      for (let i = 0; i < 7; i++) {
        const ang = (i / 7) * Math.PI * 2, r = 6 + ease(t) * 20;
        ctx.beginPath(); ctx.arc(a.at.x + Math.cos(ang) * r, a.at.y - 6 + Math.sin(ang) * r * 0.5, 5 * k + 1, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(214, 196, 160, ${0.7 * k})`; ctx.fill();
      }
      return;
    }
    if (a.kind === 'promote') {
      const k = t < 0.75 ? 1 : (1 - t) / 0.25;
      const cx = a.at.x, cy = a.at.y - 18;
      // Ring burst
      ctx.beginPath(); ctx.ellipse(cx, a.at.y, 8 + ease(Math.min(1, t * 1.6)) * 22, (8 + ease(Math.min(1, t * 1.6)) * 22) * 0.45, 0, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(251, 191, 36, ${0.8 * (1 - Math.min(1, t * 1.6))})`; ctx.lineWidth = 3; ctx.stroke();
      // Three chevrons rising one after another
      for (let i = 0; i < 3; i++) {
        const tt = Math.max(0, Math.min(1, t * 1.4 - i * 0.15));
        if (!tt) continue;
        const y = cy - ease(tt) * 34 - i * 7, w = 9 - i * 1.2;
        ctx.beginPath(); ctx.moveTo(cx - w, y); ctx.lineTo(cx, y - w * 0.7); ctx.lineTo(cx + w, y);
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.strokeStyle = `rgba(40, 24, 0, ${0.7 * k})`; ctx.lineWidth = 6; ctx.stroke();
        ctx.strokeStyle = `rgba(253, 224, 71, ${k})`; ctx.lineWidth = 3.5; ctx.stroke();
      }
      const y = cy - 46 - ease(Math.min(1, t * 2)) * 8;
      ctx.font = '800 13px -apple-system, Segoe UI, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3.5;
      ctx.strokeStyle = `rgba(40, 24, 0, ${0.85 * k})`; ctx.fillStyle = `rgba(253, 230, 138, ${k})`;
      ctx.strokeText('Veteran!', cx, y); ctx.fillText('Veteran!', cx, y);
      return;
    }
    if (a.kind === 'levelup') {
      const k = t < 0.8 ? 1 : (1 - t) / 0.2;
      for (let i = 0; i < 9; i++) {
        const x = a.at.x + (i - 4) * 5, h = 20 + ((i * 37) % 17) + ease(t) * 30;
        const g = ctx.createLinearGradient(x, a.at.y, x, a.at.y - h);
        g.addColorStop(0, `rgba(251, 191, 36, ${0.55 * k})`);
        g.addColorStop(1, 'rgba(251, 191, 36, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - 1.5, a.at.y - h, 3, h);
      }
      const y = a.at.y - 52 - ease(Math.min(1, t * 2)) * 10;
      ctx.font = '800 15px -apple-system, Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = `rgba(40, 24, 0, ${0.85 * k})`;
      ctx.fillStyle = `rgba(253, 230, 138, ${k})`;
      ctx.strokeText(a.text, a.at.x, y);
      ctx.fillText(a.text, a.at.x, y);
      drawIcon('star', a.at.x, y - 16, 12 + Math.sin(t * Math.PI) * 4, `rgba(251, 191, 36, ${k})`);
      return;
    }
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
  sfx('turn');
  if (motionQuery.matches) { showToast(`Turn ${turn}`, 'turn'); return; }
  const el = document.getElementById('turn-banner');
  document.getElementById('turn-banner-num').textContent = turn;
  el.classList.remove('show');
  void el.offsetWidth; // restart the CSS animation
  el.classList.add('show');
}
