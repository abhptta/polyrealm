// ==========================================
// 7. INPUT HANDLING (tap select, drag pan, pinch / wheel zoom)
// ==========================================
const MIN_ZOOM = 0.45, MAX_ZOOM = 2.6;
const TAP_SLOP = 8; // px a finger may wiggle and still count as a tap
const pointers = new Map(); // pointerId -> {x, y}
let gesture = null; // { startX, startY, moved, multi, lastDist, lastMid }

// Zoom by `factor` keeping the world point under screen point (sx, sy) fixed
function zoomAt(sx, sy, factor) {
  const cam = state.camera;
  const newZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, cam.zoom * factor));
  const ox = sx - view.w / 2, oy = sy - view.h / 2;
  cam.x += ox / newZoom - ox / cam.zoom;
  cam.y += oy / newZoom - oy / cam.zoom;
  cam.zoom = newZoom;
  requestRender();
}

function pinchInfo() {
  const [a, b] = [...pointers.values()];
  return { dist: Math.hypot(a.x - b.x, a.y - b.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
}

canvas.addEventListener('pointerdown', e => {
  // A new first finger means any pointer still listed lost its 'up' (an overlay
  // appeared, or the system took the gesture): drop it, or this drag would be
  // treated as a pinch
  if (e.isPrimary) { pointers.clear(); gesture = null; }
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 1) {
    gesture = { startX: e.clientX, startY: e.clientY, moved: false, multi: false };
  } else if (pointers.size === 2 && gesture) {
    const p = pinchInfo();
    Object.assign(gesture, { multi: true, lastDist: p.dist, lastMid: p.mid });
  }
});

canvas.addEventListener('pointermove', e => {
  const prev = pointers.get(e.pointerId);
  if (!prev || !gesture) return;
  const cur = { x: e.clientX, y: e.clientY };
  pointers.set(e.pointerId, cur);

  if (pointers.size >= 2) {
    const p = pinchInfo();
    state.camera.x += (p.mid.x - gesture.lastMid.x) / state.camera.zoom;
    state.camera.y += (p.mid.y - gesture.lastMid.y) / state.camera.zoom;
    if (gesture.lastDist > 0) zoomAt(p.mid.x, p.mid.y, p.dist / gesture.lastDist);
    gesture.lastDist = p.dist;
    gesture.lastMid = p.mid;
    requestRender();
    return;
  }

  if (Math.hypot(cur.x - gesture.startX, cur.y - gesture.startY) > TAP_SLOP) gesture.moved = true;
  if (gesture.moved) {
    state.camera.x += (cur.x - prev.x) / state.camera.zoom;
    state.camera.y += (cur.y - prev.y) / state.camera.zoom;
    requestRender();
  }
});

function endPointer(e, cancelled) {
  if (!pointers.has(e.pointerId)) return;
  pointers.delete(e.pointerId);
  if (pointers.size > 0) return; // wait until every finger is lifted
  const g = gesture;
  gesture = null;
  if (!cancelled && g && !g.moved && !g.multi && state.map.length > 0) {
    const t = screenToGrid(e.clientX, e.clientY);
    selectTile(t.x, t.y);
  }
}
canvas.addEventListener('pointerup', e => endPointer(e, false));
canvas.addEventListener('pointercancel', e => endPointer(e, true));
canvas.addEventListener('lostpointercapture', e => endPointer(e, true));

canvas.addEventListener('wheel', e => {
  e.preventDefault();
  zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0015));
}, { passive: false });

// Stop iOS Safari's own pinch-zoom/double-tap zoom on the page
document.addEventListener('gesturestart', e => e.preventDefault());

resizeCanvas();
requestAnimationFrame(renderLoop);
