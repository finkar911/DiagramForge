'use strict';

const GRID_SNAP = 5;
const ALIGN_TOLERANCE = 6;
const SNAP_ANGLE = 15;

/** Pointer capture can throw for synthetic or already-released pointers. */
function capturePointer(el, pointerId) {
  try { el.setPointerCapture(pointerId); } catch (err) { /* keep working without capture */ }
}

const drag = {
  mode: null,
  pointerId: null,
  startWorld: null,
  blocks: [],
  origin: null,
  handle: null,
  block: null,
  edgeFrom: null,
  additive: false,
  blockId: null,
  startScroll: null,
  startClient: null,
  moved: false,
  guide: []
};

/* ------------------------------------------------------------------ */
/* wheel zoom                                                         */
/* ------------------------------------------------------------------ */

scrollEl.addEventListener('wheel', e => {
  if (!(e.ctrlKey || e.metaKey)) return;
  e.preventDefault();
  const factor = Math.exp(-e.deltaY * 0.0018);
  zoomAt(e.clientX, e.clientY, view.zoom * factor);
}, { passive: false });

function zoomAt(clientX, clientY, nextZoom) {
  const zoom = clamp(nextZoom, 0.2, 3);
  if (Math.abs(zoom - view.zoom) < 0.0001) return;
  const r = stageEl.getBoundingClientRect();
  const mx = clientX - r.left;
  const my = clientY - r.top;
  const wx = (mx + scrollEl.scrollLeft) / view.zoom;
  const wy = (my + scrollEl.scrollTop) / view.zoom;
  view.zoom = zoom;
  layoutWorld();
  scrollEl.scrollLeft = wx * zoom - mx;
  scrollEl.scrollTop = wy * zoom - my;
  updateZoomLabel();
  if (typeof saveViewSoon === 'function') saveViewSoon();
}

function setZoom(zoom, center) {
  const r = stageEl.getBoundingClientRect();
  zoomAt(
    r.left + (center ? center.x : stageEl.clientWidth / 2),
    r.top + (center ? center.y : stageEl.clientHeight / 2),
    zoom
  );
}

function updateZoomLabel() {
  const label = document.getElementById('zoom-label');
  if (label) label.textContent = Math.round(view.zoom * 100) + '%';
  const status = document.getElementById('status-zoom');
  if (status) status.textContent = Math.round(view.zoom * 100) + '%';
}

/* ------------------------------------------------------------------ */
/* pointer down routing                                               */
/* ------------------------------------------------------------------ */

stageEl.addEventListener('pointerdown', e => {
  if (e.button === 1 || (e.button === 0 && spaceHeld)) {
    e.preventDefault();
    startPan(e);
    return;
  }
  if (e.button !== 0) return;

  const handleEl = e.target.closest('.handle');
  const rotateEl = e.target.closest('.rotator');
  const portEl = e.target.closest('.port');
  const nodeEl = e.target.closest('.node');
  const edgeEl = e.target.closest('[data-role="edge-hit"]');

  if (handleEl && nodeEl) { startResize(e, nodeEl, handleEl.dataset.dir); return; }
  if (rotateEl && nodeEl) { startRotate(e, nodeEl); return; }
  if (portEl && nodeEl) { startConnect(e, nodeEl, portEl.dataset.side); return; }
  if (nodeEl) { startDrag(e, nodeEl); return; }
  if (edgeEl) {
    selectEdge(edgeEl.dataset.id);
    renderAll();
    return;
  }
  if (e.target === scrollEl || e.target === sizerEl || e.target === worldEl || e.target === blockLayerEl) {
    startMarquee(e);
  }
});

/* ------------------------------------------------------------------ */
/* pan                                                                */
/* ------------------------------------------------------------------ */

let spaceHeld = false;

function startPan(e) {
  drag.mode = 'pan';
  drag.pointerId = e.pointerId;
  drag.startClient = { x: e.clientX, y: e.clientY };
  drag.startScroll = { x: scrollEl.scrollLeft, y: scrollEl.scrollTop };
  scrollEl.classList.add('panning');
  capturePointer(stageEl, e.pointerId);
  stageEl.addEventListener('pointermove', onPanMove);
  stageEl.addEventListener('pointerup', onPanEnd);
  stageEl.addEventListener('pointercancel', onPanEnd);
}

function onPanMove(e) {
  if (drag.mode !== 'pan') return;
  scrollEl.scrollLeft = drag.startScroll.x - (e.clientX - drag.startClient.x);
  scrollEl.scrollTop = drag.startScroll.y - (e.clientY - drag.startClient.y);
}

function onPanEnd() {
  drag.mode = null;
  scrollEl.classList.remove('panning');
  stageEl.removeEventListener('pointermove', onPanMove);
  stageEl.removeEventListener('pointerup', onPanEnd);
  stageEl.removeEventListener('pointercancel', onPanEnd);
}

/* ------------------------------------------------------------------ */
/* edge auto-scroll while dragging                                    */
/* ------------------------------------------------------------------ */

function autoScroll(clientX, clientY) {
  const r = stageEl.getBoundingClientRect();
  const margin = 44;
  const speed = 18;
  let sx = 0, sy = 0;
  if (clientX < r.left + margin) sx = -speed;
  else if (clientX > r.right - margin) sx = speed;
  if (clientY < r.top + margin) sy = -speed;
  else if (clientY > r.bottom - margin) sy = speed;
  if (sx) scrollEl.scrollLeft += sx;
  if (sy) scrollEl.scrollTop += sy;
}

/* ------------------------------------------------------------------ */
/* block drag                                                         */
/* ------------------------------------------------------------------ */

function startDrag(e, nodeEl) {
  const id = nodeEl.dataset.id;
  const additive = e.shiftKey || e.ctrlKey || e.metaKey;
  if (!doc.selection.blockIds.includes(id)) {
    selectBlock(id, additive);
  } else if (additive) {
    selectBlock(id, true);
  }
  renderSelection();

  const blocks = selectedBlocks().map(b => ({ id: b.id, x: b.x, y: b.y }));
  if (!blocks.length) return;

  drag.mode = 'drag';
  drag.pointerId = e.pointerId;
  drag.additive = additive;
  drag.blockId = id;
  drag.startWorld = clientToWorld(e.clientX, e.clientY);
  drag.blocks = blocks;
  drag.moved = false;
  nodeEl.classList.add('dragging');
  capturePointer(stageEl, e.pointerId);
  stageEl.addEventListener('pointermove', onDragMove);
  stageEl.addEventListener('pointerup', onDragEnd);
  stageEl.addEventListener('pointercancel', onDragEnd);
}

function onDragMove(e) {
  if (drag.mode !== 'drag') return;
  autoScroll(e.clientX, e.clientY);
  const w = clientToWorld(e.clientX, e.clientY);
  let dx = w.x - drag.startWorld.x;
  let dy = w.y - drag.startWorld.y;
  if (Math.abs(dx) > 1 || Math.abs(dy) > 1) drag.moved = true;

  const primary = drag.blocks[0];
  if (!e.altKey) {
    const snapped = snapDrag(primary, dx, dy);
    dx = snapped.dx;
    dy = snapped.dy;
  }

  drag.blocks.forEach(ref => {
    const b = blockById(ref.id);
    if (!b) return;
    b.x = ref.x + dx;
    b.y = ref.y + dy;
  });
  // the world starts at 0,0 — stop the selection at that edge instead of losing it off-canvas
  let minX = Infinity, minY = Infinity;
  drag.blocks.forEach(ref => {
    const b = blockById(ref.id);
    if (b) { minX = Math.min(minX, b.x); minY = Math.min(minY, b.y); }
  });
  if (minX < 0 || minY < 0) {
    const shiftX = minX < 0 ? -minX : 0;
    const shiftY = minY < 0 ? -minY : 0;
    drag.blocks.forEach(ref => {
      const b = blockById(ref.id);
      if (b) { b.x += shiftX; b.y += shiftY; }
    });
  }
  updateNodeTransforms(drag.blocks.map(b => b.id));
  growWorldIfNeeded();
  renderEdges();
  renderOverlay();
  syncGeometryFields();
}

/**
 * Snaps the dragged block to the grid and to the centres/edges of other blocks.
 * Returns the adjusted delta for the whole selection.
 */
function snapDrag(primary, dx, dy) {
  const block = blockById(primary.id);
  if (!block) return { dx, dy };
  const left = primary.x + dx;
  const top = primary.y + dy;
  const cx = left + block.w / 2;
  const cy = top + block.h / 2;
  const tol = ALIGN_TOLERANCE / view.zoom;
  const guides = [];

  let bestX = null;
  let bestY = null;
  const others = doc.state.blocks.filter(b => b.id !== primary.id &&
    !doc.selection.blockIds.includes(b.id));

  others.forEach(o => {
    const ocx = o.x + o.w / 2;
    const ocy = o.y + o.h / 2;
    [
      { v: ocx, d: cx - ocx, size: o.h },
      { v: o.x, d: left - o.x, size: o.h },
      { v: o.x + o.w, d: left + block.w - (o.x + o.w), size: o.h }
    ].forEach(c => {
      if (Math.abs(c.d) <= tol && (!bestX || Math.abs(c.d) < Math.abs(bestX.d))) {
        bestX = { d: c.d, v: c.v, from: o };
      }
    });
    [
      { v: ocy, d: cy - ocy },
      { v: o.y, d: top - o.y },
      { v: o.y + o.h, d: top + block.h - (o.y + o.h) }
    ].forEach(c => {
      if (Math.abs(c.d) <= tol && (!bestY || Math.abs(c.d) < Math.abs(bestY.d))) {
        bestY = { d: c.d, v: c.v, from: o };
      }
    });
  });

  let nx = left;
  let ny = top;
  if (bestX) {
    nx = left - bestX.d;
    guides.push({ x1: bestX.v, y1: Math.min(top, bestX.from.y) - 20, x2: bestX.v, y2: Math.max(top + block.h, bestX.from.y + bestX.from.h) + 20 });
  } else {
    nx = Math.round(left / GRID_SNAP) * GRID_SNAP;
  }
  if (bestY) {
    ny = top - bestY.d;
    guides.push({ x1: Math.min(nx, bestY.from.x) - 20, y1: bestY.v, x2: Math.max(nx + block.w, bestY.from.x + bestY.from.w) + 20, y2: bestY.v });
  } else {
    ny = Math.round(top / GRID_SNAP) * GRID_SNAP;
  }
  ui.overlay.guides = guides;
  return { dx: nx - primary.x, dy: ny - primary.y };
}

function onDragEnd() {
  if (drag.mode !== 'drag') return;
  const moved = drag.moved;
  const additive = drag.additive;
  const clickedId = drag.blockId;
  cleanupDrag();
  ui.overlay.guides = [];
  if (!moved && !additive && clickedId) {
    selectBlock(clickedId, false);
    renderSelection();
    return;
  }
  if (moved) commitChange();
  renderAll();
  saveToLocalStorage();
}

/* ------------------------------------------------------------------ */
/* resize                                                             */
/* ------------------------------------------------------------------ */

function startResize(e, nodeEl, dir) {
  const block = blockById(nodeEl.dataset.id);
  if (!block) return;
  selectBlock(block.id, false);
  renderSelection();

  drag.mode = 'resize';
  drag.pointerId = e.pointerId;
  drag.block = block;
  drag.handle = dir;
  drag.origin = { x: block.x, y: block.y, w: block.w, h: block.h, angle: block.angle || 0 };
  drag.moved = false;
  capturePointer(stageEl, e.pointerId);
  stageEl.addEventListener('pointermove', onResizeMove);
  stageEl.addEventListener('pointerup', onResizeEnd);
  stageEl.addEventListener('pointercancel', onResizeEnd);
}

function onResizeMove(e) {
  if (drag.mode !== 'resize' || !drag.block) return;
  const block = drag.block;
  const o = drag.origin;
  const dir = drag.handle;
  const dxSign = dir.includes('e') ? 1 : dir.includes('w') ? -1 : 0;
  const dySign = dir.includes('s') ? 1 : dir.includes('n') ? -1 : 0;

  const a = o.angle * Math.PI / 180;
  const cos = Math.cos(a), sin = Math.sin(a);
  const toLocal = (x, y) => ({ x: x * cos + y * sin, y: -x * sin + y * cos });

  const cx = o.x + o.w / 2;
  const cy = o.y + o.h / 2;
  const fixedLocal = { x: dxSign ? -dxSign * o.w / 2 : 0, y: dySign ? -dySign * o.h / 2 : 0 };
  const fixedWorld = {
    x: cx + fixedLocal.x * cos - fixedLocal.y * sin,
    y: cy + fixedLocal.x * sin + fixedLocal.y * cos
  };

  const p = clientToWorld(e.clientX, e.clientY);
  const v = toLocal(p.x - fixedWorld.x, p.y - fixedWorld.y);

  let w = o.w;
  let h = o.h;
  if (dxSign) w = clamp(dxSign * v.x, MIN_W, 4000);
  if (dySign) h = clamp(dySign * v.y, MIN_H, 4000);
  if (!e.altKey) {
    w = Math.max(MIN_W, Math.round(w / GRID_SNAP) * GRID_SNAP);
    h = Math.max(MIN_H, Math.round(h / GRID_SNAP) * GRID_SNAP);
  }

  const newCenter = {
    x: fixedWorld.x + (dxSign * w / 2) * cos - (dySign * h / 2) * sin,
    y: fixedWorld.y + (dxSign * w / 2) * sin + (dySign * h / 2) * cos
  };

  block.w = Math.round(w);
  block.h = Math.round(h);
  block.x = Math.round(newCenter.x - block.w / 2);
  block.y = Math.round(newCenter.y - block.h / 2);
  drag.moved = true;

  updateNodeGeometry(block);
  renderEdges();
  syncGeometryFields();
}

function onResizeEnd() {
  if (drag.mode !== 'resize') return;
  const moved = drag.moved;
  cleanupDrag();
  if (moved) commitChange();
  drag.block = null;
  renderAll();
  saveToLocalStorage();
}

/** Updates a block element in place after its size changed. */
function updateNodeGeometry(block) {
  const el = blockLayerEl.querySelector(`.node[data-id="${block.id}"]`);
  if (!el) return;
  const def = typeDefinition(block.type);
  el.style.width = block.w + 'px';
  el.style.height = block.h + 'px';
  el.style.transform = `translate(${block.x}px, ${block.y}px) rotate(${block.angle || 0}deg)`;
  const svg = el.querySelector('svg.shape');
  if (svg) {
    svg.setAttribute('width', block.w);
    svg.setAttribute('height', block.h);
    svg.setAttribute('viewBox', `0 0 ${block.w} ${block.h}`);
    const path = svg.querySelector('.shape-body');
    if (path) path.setAttribute('d', def.shape.path(block.w, block.h));
  }
  const ink = def.shape.ink(block.w, block.h);
  const text = el.querySelector('.node-text');
  if (text) {
    text.style.left = ink.x + 'px';
    text.style.top = ink.y + 'px';
    text.style.width = ink.w + 'px';
    text.style.height = ink.h + 'px';
  }
  if (typeof fitNodeText === 'function') fitNodeText(el, block);
}

/* ------------------------------------------------------------------ */
/* rotate                                                             */
/* ------------------------------------------------------------------ */

function startRotate(e, nodeEl) {
  const block = blockById(nodeEl.dataset.id);
  if (!block) return;
  selectBlock(block.id, false);
  renderSelection();

  drag.mode = 'rotate';
  drag.pointerId = e.pointerId;
  drag.block = block;
  drag.origin = { angle: block.angle || 0 };
  drag.moved = false;
  drag.startWorld = clientToWorld(e.clientX, e.clientY);
  const cx = block.x + block.w / 2;
  const cy = block.y + block.h / 2;
  drag.origin.pointerAngle = Math.atan2(drag.startWorld.y - cy, drag.startWorld.x - cx) * 180 / Math.PI;
  capturePointer(stageEl, e.pointerId);
  stageEl.addEventListener('pointermove', onRotateMove);
  stageEl.addEventListener('pointerup', onRotateEnd);
  stageEl.addEventListener('pointercancel', onRotateEnd);
}

function onRotateMove(e) {
  if (drag.mode !== 'rotate' || !drag.block) return;
  const block = drag.block;
  const cx = block.x + block.w / 2;
  const cy = block.y + block.h / 2;
  const p = clientToWorld(e.clientX, e.clientY);
  const angle = Math.atan2(p.y - cy, p.x - cx) * 180 / Math.PI;
  let next = drag.origin.angle + (angle - drag.origin.pointerAngle);
  if (e.shiftKey) next = Math.round(next / SNAP_ANGLE) * SNAP_ANGLE;
  next = ((Math.round(next * 10) / 10) % 360 + 360) % 360;
  block.angle = next;
  drag.moved = true;
  updateNodeGeometry(block);
  renderEdges();
  syncGeometryFields();
}

function onRotateEnd() {
  if (drag.mode !== 'rotate') return;
  const moved = drag.moved;
  cleanupDrag();
  if (moved) commitChange();
  drag.block = null;
  renderAll();
  saveToLocalStorage();
}

/* ------------------------------------------------------------------ */
/* connect                                                            */
/* ------------------------------------------------------------------ */

/** Topmost block whose rotated rectangle contains the world point. */
function blockAtWorldPoint(x, y) {
  for (let i = doc.state.blocks.length - 1; i >= 0; i--) {
    const b = doc.state.blocks[i];
    const a = (b.angle || 0) * Math.PI / 180;
    const cos = Math.cos(a), sin = Math.sin(a);
    const dx = x - (b.x + b.w / 2);
    const dy = y - (b.y + b.h / 2);
    const lx = dx * cos + dy * sin;
    const ly = -dx * sin + dy * cos;
    if (Math.abs(lx) <= b.w / 2 && Math.abs(ly) <= b.h / 2) return b;
  }
  return null;
}

function connectTargetAt(clientX, clientY) {
  const p = clientToWorld(clientX, clientY);
  const target = blockAtWorldPoint(p.x, p.y);
  return target && drag.edgeFrom && target.id !== drag.edgeFrom.id ? target : null;
}

function startConnect(e, nodeEl, side) {
  e.stopPropagation();
  const block = blockById(nodeEl.dataset.id);
  if (!block) return;
  selectBlock(block.id, false);
  renderSelection();

  drag.mode = 'connect';
  drag.pointerId = e.pointerId;
  drag.edgeFrom = { id: block.id, side };
  const anchor = anchorOf(block, side);
  drag.startWorld = anchor;
  nodeEl.classList.add('port-open');
  ui.overlay.temp = { x1: anchor.x, y1: anchor.y, x2: anchor.x, y2: anchor.y };
  capturePointer(nodeEl, e.pointerId);
  stageEl.addEventListener('pointermove', onConnectMove);
  stageEl.addEventListener('pointerup', onConnectEnd);
  stageEl.addEventListener('pointercancel', onConnectEnd);
  renderOverlay();
}

function onConnectMove(e) {
  if (drag.mode !== 'connect') return;
  const p = clientToWorld(e.clientX, e.clientY);
  const t = ui.overlay.temp;
  if (t) { t.x2 = p.x; t.y2 = p.y; }

  const target = connectTargetAt(e.clientX, e.clientY);
  blockLayerEl.querySelectorAll('.node.connect-target').forEach(n => n.classList.remove('connect-target'));
  if (target) {
    const el = blockLayerEl.querySelector(`.node[data-id="${target.id}"]`);
    if (el) el.classList.add('connect-target');
  }
  renderOverlay();
}

function onConnectEnd(e) {
  if (drag.mode !== 'connect') return;
  const from = drag.edgeFrom;
  const target = connectTargetAt(e.clientX, e.clientY);
  let created = null;
  if (target) {
    const anchor = anchorOf(blockById(from.id), from.side);
    const toSide = nearestSide(target, anchor.x, anchor.y);
    created = addEdge(from.id, target.id, from.side, toSide);
  }
  cleanupDrag();
  ui.overlay.temp = null;
  blockLayerEl.querySelectorAll('.node.connect-target').forEach(n => n.classList.remove('connect-target'));
  blockLayerEl.querySelectorAll('.node.port-open').forEach(n => n.classList.remove('port-open'));
  if (created) {
    selectEdge(created.id);
    commitChange();
    setStatus('Связь создана', 1200);
    saveToLocalStorage();
  }
  renderAll();
}

/* ------------------------------------------------------------------ */
/* marquee select                                                     */
/* ------------------------------------------------------------------ */

function startMarquee(e) {
  if (!(e.shiftKey || e.ctrlKey || e.metaKey)) {
    clearSelection();
  }
  const p = clientToWorld(e.clientX, e.clientY);
  drag.mode = 'marquee';
  drag.pointerId = e.pointerId;
  drag.startWorld = p;
  ui.overlay.marquee = { x: p.x, y: p.y, w: 0, h: 0 };
  capturePointer(stageEl, e.pointerId);
  stageEl.addEventListener('pointermove', onMarqueeMove);
  stageEl.addEventListener('pointerup', onMarqueeEnd);
  stageEl.addEventListener('pointercancel', onMarqueeEnd);
  renderAll();
}

function onMarqueeMove(e) {
  if (drag.mode !== 'marquee') return;
  const p = clientToWorld(e.clientX, e.clientY);
  const x = Math.min(p.x, drag.startWorld.x);
  const y = Math.min(p.y, drag.startWorld.y);
  const w = Math.abs(p.x - drag.startWorld.x);
  const h = Math.abs(p.y - drag.startWorld.y);
  ui.overlay.marquee = { x, y, w, h };
  const box = { x, y, w, h };
  doc.selection.blockIds = doc.state.blocks
    .filter(b => {
      const r = blockRect(b);
      return r.x < box.x + box.w && r.x + r.w > box.x && r.y < box.y + box.h && r.y + r.h > box.y;
    })
    .map(b => b.id);
  renderNodes();
  syncInspector();
  renderOverlay();
}

function onMarqueeEnd() {
  if (drag.mode !== 'marquee') return;
  cleanupDrag();
  ui.overlay.marquee = null;
  renderAll();
}

/** Axis-aligned bounds of a rotated block, used for marquee hit tests. */
function blockRect(b) {
  const corners = rotatedCorners(b);
  const xs = corners.map(p => p.x);
  const ys = corners.map(p => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

/* ------------------------------------------------------------------ */
/* cleanup                                                            */
/* ------------------------------------------------------------------ */

function cleanupDrag() {
  stageEl.removeEventListener('pointermove', onDragMove);
  stageEl.removeEventListener('pointerup', onDragEnd);
  stageEl.removeEventListener('pointercancel', onDragEnd);
  stageEl.removeEventListener('pointermove', onResizeMove);
  stageEl.removeEventListener('pointerup', onResizeEnd);
  stageEl.removeEventListener('pointercancel', onResizeEnd);
  stageEl.removeEventListener('pointermove', onRotateMove);
  stageEl.removeEventListener('pointerup', onRotateEnd);
  stageEl.removeEventListener('pointercancel', onRotateEnd);
  stageEl.removeEventListener('pointermove', onConnectMove);
  stageEl.removeEventListener('pointerup', onConnectEnd);
  stageEl.removeEventListener('pointercancel', onConnectEnd);
  stageEl.removeEventListener('pointermove', onMarqueeMove);
  stageEl.removeEventListener('pointerup', onMarqueeEnd);
  stageEl.removeEventListener('pointercancel', onMarqueeEnd);
  blockLayerEl.querySelectorAll('.node.dragging').forEach(n => n.classList.remove('dragging'));
  drag.mode = null;
  drag.pointerId = null;
  drag.blocks = [];
  drag.edgeFrom = null;
  drag.moved = false;
}

/* ------------------------------------------------------------------ */
/* keyboard                                                           */
/* ------------------------------------------------------------------ */

document.addEventListener('keydown', e => {
  const target = e.target;
  const typing = target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);

  if (e.code === 'Space' && !typing && !spaceHeld) {
    spaceHeld = true;
    scrollEl.classList.add('pan-ready');
    e.preventDefault();
    return;
  }

  if (typing) return;

  const mod = e.ctrlKey || e.metaKey;
  if (mod && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    if (e.shiftKey) doRedo(); else doUndo();
    return;
  }
  if (mod && e.key.toLowerCase() === 'y') {
    e.preventDefault();
    doRedo();
    return;
  }
  if (mod && e.key.toLowerCase() === 'd') {
    e.preventDefault();
    duplicateSelection();
    return;
  }
  if (mod && e.key.toLowerCase() === 's') {
    e.preventDefault();
    saveJSON();
    return;
  }
  if (mod && (e.key === '=' || e.key === '+')) {
    e.preventDefault();
    setZoom(view.zoom * 1.15);
    return;
  }
  if (mod && e.key === '-') {
    e.preventDefault();
    setZoom(view.zoom / 1.15);
    return;
  }
  if (mod && e.key === '0') {
    e.preventDefault();
    setZoom(1);
    return;
  }
  if (mod && e.key.toLowerCase() === 'a') {
    e.preventDefault();
    doc.selection.blockIds = doc.state.blocks.map(b => b.id);
    doc.selection.edgeId = null;
    renderAll();
    return;
  }

  if (e.key === 'Delete' || e.key === 'Backspace') {
    if (!hasSelection()) return;
    e.preventDefault();
    deleteSelection();
    return;
  }
  if (e.key === 'Escape') {
    clearSelection();
    if (drag.mode) cleanupDrag();
    renderAll();
    return;
  }
  if (e.key === 'Enter' && doc.selection.blockIds.length === 1) {
    e.preventDefault();
    document.getElementById('insp-title').focus();
    return;
  }
  if (e.key.startsWith('Arrow') && doc.selection.blockIds.length) {
    e.preventDefault();
    const step = e.shiftKey ? 10 : 1;
    const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
    const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
    selectedBlocks().forEach(b => { b.x += dx; b.y += dy; });
    renderAll();
    scheduleNudgeCommit();
    return;
  }

  if (/^[1-9]$/.test(e.key) && !mod && !e.altKey) {
    const item = PALETTE_GROUPS[0].items.find(i => i.hotkey === e.key);
    if (item) {
      e.preventDefault();
      addBlockAtViewportCenter(item.type);
    }
  }
});

document.addEventListener('keyup', e => {
  if (e.code === 'Space') {
    spaceHeld = false;
    scrollEl.classList.remove('pan-ready');
  }
});

/* ------------------------------------------------------------------ */
/* actions                                                            */
/* ------------------------------------------------------------------ */

let nudgeTimer = 0;
/** Groups rapid arrow-key nudges into one undo step. */
function scheduleNudgeCommit() {
  clearTimeout(nudgeTimer);
  nudgeTimer = setTimeout(() => {
    commitChange();
    saveToLocalStorage();
    updateStatusBar();
  }, 500);
}

function deleteSelection() {
  if (doc.selection.blockIds.length) {
    removeBlocks(doc.selection.blockIds);
    commitChange();
    setStatus('Блоки удалены', 1400);
  } else if (doc.selection.edgeId) {
    removeEdge(doc.selection.edgeId);
    commitChange();
    setStatus('Связь удалена', 1400);
  }
  renderAll();
  saveToLocalStorage();
}

function duplicateSelection() {
  if (!doc.selection.blockIds.length) return;
  const created = duplicateBlocks(doc.selection.blockIds);
  doc.selection.blockIds = created;
  commitChange();
  renderAll();
  setStatus('Блоки дублированы', 1400);
  saveToLocalStorage();
}

function doUndo() {
  if (undo()) {
    renderAll();
    saveToLocalStorage();
    setStatus('Отменено', 1000);
  }
}

function doRedo() {
  if (redo()) {
    renderAll();
    saveToLocalStorage();
    setStatus('Возвращено', 1000);
  }
}

function addBlockAtViewportCenter(type) {
  const r = stageEl.getBoundingClientRect();
  const p = clientToWorld(r.left + r.width / 2, r.top + r.height / 2);
  const meta = PALETTE_GROUPS[0].items.find(i => i.type === type);
  const custom = customTypeById(type);
  const size = (meta && meta.default) || (custom ? { w: custom.w, h: custom.h } : { w: 160, h: 72 });
  const block = addBlock(type, p.x - size.w / 2, p.y - size.h / 2);
  doc.selection.blockIds = [block.id];
  doc.selection.edgeId = null;
  commitChange();
  renderAll();
  saveToLocalStorage();
  document.getElementById('insp-title').focus();
  document.getElementById('insp-title').select();
  setStatus(`Добавлено: ${t(typeDefinition(type).label)}`, 1400);
}

/* ------------------------------------------------------------------ */
/* palette drag & drop                                                */
/* ------------------------------------------------------------------ */

function makePaletteDraggable(button, type) {
  button.draggable = true;
  button.addEventListener('dragstart', e => {
    e.dataTransfer.setData('text/plain', 'diagram-block:' + type);
    e.dataTransfer.effectAllowed = 'copy';
  });
}

stageEl.addEventListener('dragover', e => {
  if (!e.dataTransfer) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = 'copy';
});

stageEl.addEventListener('drop', e => {
  const data = e.dataTransfer && e.dataTransfer.getData('text/plain');
  if (!data || !data.startsWith('diagram-block:')) return;
  e.preventDefault();
  const type = data.slice('diagram-block:'.length);
  const custom = customTypeById(type);
  if (!SHAPES[type] && !custom) return;
  const p = clientToWorld(e.clientX, e.clientY);
  const meta = PALETTE_GROUPS[0].items.find(i => i.type === type);
  const size = (meta && meta.default) || (custom ? { w: custom.w, h: custom.h } : { w: 160, h: 72 });
  const block = addBlock(type, p.x - size.w / 2, p.y - size.h / 2);
  doc.selection.blockIds = [block.id];
  commitChange();
  renderAll();
  saveToLocalStorage();
  setStatus(`Добавлено: ${t(typeDefinition(type).label)}`, 1400);
});

/* double click on empty canvas adds a process block there */
stageEl.addEventListener('dblclick', e => {
  if (e.target.closest('.node')) return;
  if (e.target !== scrollEl && e.target !== sizerEl && e.target !== worldEl) return;
  const p = clientToWorld(e.clientX, e.clientY);
  const block = addBlock('process', p.x - 80, p.y - 36);
  doc.selection.blockIds = [block.id];
  commitChange();
  renderAll();
  saveToLocalStorage();
});
