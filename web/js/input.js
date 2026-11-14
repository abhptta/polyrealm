// ==========================================
// 7. INPUT HANDLING (PAN, ZOOM, CLICK)
// ==========================================
canvas.addEventListener('pointerdown', e => {
  state.isDragging = true;
  state.dragMoved = false;
  state.dragStart = { x: e.clientX, y: e.clientY };
});

canvas.addEventListener('pointermove', e => {
  if (!state.isDragging) return;
  const dx = e.clientX - state.dragStart.x;
  const dy = e.clientY - state.dragStart.y;
  if (Math.hypot(dx, dy) > 6) state.dragMoved = true;
  state.camera.x += dx / state.camera.zoom;
  state.camera.y += dy / state.camera.zoom;
  state.dragStart = { x: e.clientX, y: e.clientY };
});

canvas.addEventListener('pointerup', e => {
  state.isDragging = false;
  if (!state.dragMoved && state.map.length > 0) {
    const g = screenToGrid(e.clientX, e.clientY);
    selectTile(g.x, g.y);
  }
});

canvas.addEventListener('wheel', e => {
  e.preventDefault();
  const factor = e.deltaY < 0 ? 1.1 : 0.9;
  state.camera.zoom = Math.min(2.2, Math.max(0.45, state.camera.zoom * factor));
}, { passive: false });

requestAnimationFrame(renderLoop);
