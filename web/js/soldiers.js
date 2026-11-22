// ==========================================
// 6c. FOOT SOLDIER SPRITES (Spearman, Swordsman, Axeman, Berserker)
// ==========================================
// Full 2.5D figures in realm colours, drawn like the Spartan: legs, a tunic in
// the realm colour with a dark belt, a helmet, and the unit's own weapon and kit.
const STEEL = ['#f1f5f9', '#94a3b8', '#475569'];
const WOOD = '#6b4423';

function steelGradient(x0, y0, x1, y1) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, STEEL[0]); g.addColorStop(0.5, STEEL[1]); g.addColorStop(1, STEEL[2]);
  return g;
}

function soldierLegs(x, y, boot) {
  ctx.fillStyle = '#3b2a1a';
  ctx.fillRect(x - 5, y - 9, 3.5, 8);
  ctx.fillRect(x + 1.5, y - 9, 3.5, 8);
  ctx.fillStyle = boot;
  ctx.fillRect(x - 5.5, y - 3, 4.5, 3);
  ctx.fillRect(x + 1, y - 3, 4.5, 3);
}

function soldierTunic(x, y, f, wide = 0) {
  ctx.fillStyle = f.color;
  ctx.beginPath();
  ctx.moveTo(x - 7 - wide, y - 9); ctx.lineTo(x + 7 + wide, y - 9); ctx.lineTo(x + 6, y - 22); ctx.lineTo(x - 6, y - 22);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 0.8; ctx.stroke();
  ctx.fillStyle = f.dark;
  ctx.fillRect(x - 6.5, y - 13, 13, 2);
}

function soldierArm(x0, y0, x1, y1, sleeve) {
  ctx.strokeStyle = sleeve; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  ctx.fillStyle = '#d6a77a';
  ctx.beginPath(); ctx.arc(x1, y1, 1.8, 0, Math.PI * 2); ctx.fill();
}

// Spearman: quilted coat, open kettle helmet, a long pike with a realm pennant
function drawSpearman(x, y, f) {
  soldierLegs(x, y, '#4b3621');
  ctx.strokeStyle = WOOD; ctx.lineWidth = 2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x + 9, y); ctx.lineTo(x + 6, y - 46); ctx.stroke();
  ctx.fillStyle = steelGradient(x + 4, y - 52, x + 8, y - 44);
  ctx.beginPath(); ctx.moveTo(x + 5.8, y - 53); ctx.lineTo(x + 3.8, y - 45); ctx.lineTo(x + 8.2, y - 45.4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = f.accent;
  ctx.beginPath(); ctx.moveTo(x + 6.3, y - 43); ctx.lineTo(x + 15, y - 40.5); ctx.lineTo(x + 6.6, y - 38); ctx.closePath(); ctx.fill();
  soldierTunic(x, y, f, 1);
  ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 0.7;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(x - 5 + i * 4, y - 21); ctx.lineTo(x - 6 + i * 4.5, y - 14); ctx.stroke(); }
  soldierArm(x + 3, y - 19, x + 7.5, y - 24, f.dark);
  soldierArm(x - 4, y - 19, x + 7, y - 15, f.dark);
  const hy = y - 27;
  ctx.fillStyle = '#d6a77a'; ctx.beginPath(); ctx.arc(x, hy + 1, 4.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = steelGradient(x - 8, hy - 6, x + 8, hy + 2);
  ctx.beginPath(); ctx.ellipse(x, hy - 1.5, 8, 2.2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x, hy - 1.5, 4.8, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 0.7; ctx.stroke();
}

// Swordsman: mail-grey sleeves, nasal helmet, a kite shield in realm colours, sword raised
function drawSwordsman(x, y, f) {
  soldierLegs(x, y, '#334155');
  ctx.save();
  ctx.translate(x + 9, y - 20); ctx.rotate(-0.35);
  ctx.fillStyle = steelGradient(-1.5, -18, 1.5, 0);
  ctx.beginPath(); ctx.moveTo(-1.3, 0); ctx.lineTo(-1.3, -15); ctx.lineTo(0, -18); ctx.lineTo(1.3, -15); ctx.lineTo(1.3, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d4a017'; ctx.fillRect(-4, -0.5, 8, 2); ctx.fillStyle = '#3b2a1a'; ctx.fillRect(-1, 1.5, 2, 4);
  ctx.restore();
  soldierTunic(x, y, f);
  soldierArm(x + 4, y - 19, x + 9, y - 19, '#94a3b8');
  const hy = y - 27;
  ctx.fillStyle = '#d6a77a'; ctx.beginPath(); ctx.arc(x, hy + 1, 4.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = steelGradient(x - 6, hy - 7, x + 6, hy + 3);
  ctx.beginPath(); ctx.arc(x, hy, 5.4, Math.PI, 0); ctx.lineTo(x + 5.4, hy + 1); ctx.lineTo(x - 5.4, hy + 1); ctx.closePath(); ctx.fill();
  ctx.fillRect(x - 0.8, hy, 1.6, 4.2);
  ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 0.7; ctx.stroke();
  // kite shield
  const sx = x - 5.5, sy = y - 18;
  ctx.beginPath();
  ctx.moveTo(sx - 6.5, sy - 6); ctx.quadraticCurveTo(sx, sy - 9, sx + 6.5, sy - 6);
  ctx.lineTo(sx + 5.5, sy + 3); ctx.quadraticCurveTo(sx + 3, sy + 9, sx, sy + 13); ctx.quadraticCurveTo(sx - 3, sy + 9, sx - 5.5, sy + 3);
  ctx.closePath();
  const face = ctx.createLinearGradient(sx - 6, sy - 8, sx + 6, sy + 12);
  face.addColorStop(0, '#ffffff'); face.addColorStop(0.25, f.color); face.addColorStop(1, f.dark);
  ctx.fillStyle = face; ctx.fill();
  ctx.strokeStyle = '#d4a017'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.strokeStyle = f.accent === '#1c1917' ? '#fde68a' : f.accent; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(sx - 5.5, sy - 1); ctx.lineTo(sx + 5.5, sy - 1); ctx.stroke();
  ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(sx, sy + 3.5, 1.8, 0, Math.PI * 2); ctx.fill();
}

// Axeman: leather jerkin with a realm sash, a hood, a broad axe over the shoulder
function drawAxeman(x, y, f) {
  soldierLegs(x, y, '#4b3621');
  ctx.strokeStyle = WOOD; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 6, y - 12); ctx.lineTo(x + 9, y - 36); ctx.stroke();
  ctx.fillStyle = steelGradient(x + 4, y - 44, x + 18, y - 30);
  ctx.beginPath();
  ctx.moveTo(x + 7, y - 34); ctx.quadraticCurveTo(x + 9, y - 43, x + 17, y - 42);
  ctx.quadraticCurveTo(x + 14, y - 36, x + 17, y - 29); ctx.quadraticCurveTo(x + 11, y - 30, x + 9.5, y - 31.5); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 0.8; ctx.stroke();
  ctx.fillStyle = '#7c4a21';
  ctx.beginPath(); ctx.moveTo(x - 7, y - 9); ctx.lineTo(x + 7, y - 9); ctx.lineTo(x + 6, y - 22); ctx.lineTo(x - 6, y - 22); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = f.color; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x - 6, y - 21); ctx.lineTo(x + 6, y - 11); ctx.stroke();
  ctx.fillStyle = f.dark; ctx.fillRect(x - 6.5, y - 13, 13, 2);
  soldierArm(x - 3, y - 19, x - 1, y - 18, '#7c4a21');
  soldierArm(x + 3, y - 19, x + 4, y - 25, '#7c4a21');
  const hy = y - 27;
  ctx.fillStyle = '#d6a77a'; ctx.beginPath(); ctx.arc(x, hy + 1, 4.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = f.dark;
  ctx.beginPath(); ctx.arc(x, hy, 5.6, Math.PI * 0.95, Math.PI * 2.05); ctx.lineTo(x + 6, hy + 5); ctx.lineTo(x + 3.5, hy + 4); ctx.lineTo(x + 3.5, hy); ctx.lineTo(x - 3.5, hy); ctx.lineTo(x - 3.5, hy + 4); ctx.lineTo(x - 6, hy + 5); ctx.closePath(); ctx.fill();
}

// Berserker: fur mantle, horned helmet, an axe raised in each hand
function drawBerserker(x, y, f) {
  soldierLegs(x, y, '#3b2a1a');
  const axe = (hx, hy, dir) => {
    ctx.strokeStyle = WOOD; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + dir * 4, hy - 15); ctx.stroke();
    ctx.fillStyle = steelGradient(hx, hy - 20, hx + dir * 10, hy - 10);
    ctx.beginPath(); ctx.moveTo(hx + dir * 3.5, hy - 13); ctx.quadraticCurveTo(hx + dir * 6, hy - 20, hx + dir * 11, hy - 18);
    ctx.quadraticCurveTo(hx + dir * 8, hy - 14, hx + dir * 10, hy - 9); ctx.quadraticCurveTo(hx + dir * 6, hy - 10, hx + dir * 3.8, hy - 11); ctx.closePath(); ctx.fill();
  };
  axe(x + 8, y - 20, 1);
  axe(x - 8, y - 20, -1);
  soldierTunic(x, y, f, 1);
  ctx.fillStyle = '#6b5b4b';
  ctx.beginPath(); ctx.moveTo(x - 8, y - 22); ctx.quadraticCurveTo(x, y - 17, x + 8, y - 22); ctx.lineTo(x + 6.5, y - 25); ctx.lineTo(x - 6.5, y - 25); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#a8a29e'; ctx.lineWidth = 0.7;
  for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(x + i * 2, y - 23.5); ctx.lineTo(x + i * 2.3, y - 20); ctx.stroke(); }
  soldierArm(x + 5, y - 21, x + 8, y - 20, '#d6a77a');
  soldierArm(x - 5, y - 21, x - 8, y - 20, '#d6a77a');
  const hy = y - 28;
  ctx.fillStyle = '#d6a77a'; ctx.beginPath(); ctx.arc(x, hy + 1.5, 4.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = steelGradient(x - 6, hy - 6, x + 6, hy + 2);
  ctx.beginPath(); ctx.arc(x, hy, 5.2, Math.PI, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f5f5f4'; ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 0.7;
  [-1, 1].forEach(d => {
    ctx.beginPath(); ctx.moveTo(x + d * 4.5, hy - 2); ctx.quadraticCurveTo(x + d * 10, hy - 3, x + d * 9.5, hy - 10);
    ctx.quadraticCurveTo(x + d * 8, hy - 5.5, x + d * 4, hy - 4.5); ctx.closePath(); ctx.fill(); ctx.stroke();
  });
  ctx.fillStyle = f.accent === '#1c1917' ? '#fca5a5' : f.accent;
  ctx.fillRect(x - 3, hy + 1, 2, 1.2); ctx.fillRect(x + 1, hy + 1, 2, 1.2);
}

const SOLDIER_SPRITES = { spearman: drawSpearman, swordsman: drawSwordsman, axeman: drawAxeman, berserker: drawBerserker };
