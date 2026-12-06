'use strict';

const stageEl = document.getElementById('stage');
const scrollEl = document.getElementById('scroll');
const sizerEl = document.getElementById('sizer');
const worldEl = document.getElementById('world');
const blockLayerEl = document.getElementById('block-layer');
const edgeLayerEl = document.getElementById('edge-layer');
const overlayLayerEl = document.getElementById('overlay-layer');

const view = { zoom: 1 };
const GRID = 10;
const WORLD_PAD = 420;

const ui = {
  overlay: { marquee: null, temp: null, guides: [] },
  connectTarget: null
};

/* ------------------------------------------------------------------ */
/* coordinates                                                        */
/* ------------------------------------------------------------------ */

function clientToWorld(clientX, clientY) {
  const r = stageEl.getBoundingClientRect();
  return {
    x: (clientX - r.left + scrollEl.scrollLeft) / view.zoom,
    y: (clientY - r.top + scrollEl.scrollTop) / view.zoom
  };
}

function rotatedCorners(block) {
  const cx = block.x + block.w / 2;
  const cy = block.y + block.h / 2;
  const a = (block.angle || 0) * Math.PI / 180;
  const cos = Math.cos(a), sin = Math.sin(a);
  const hw = block.w / 2, hh = block.h / 2;
  return [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([x, y]) => ({
    x: cx + x * cos - y * sin,
    y: cy + x * sin + y * cos
  }));
}

function contentBounds(pad) {
  pad = pad === undefined ? WORLD_PAD : pad;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  doc.state.blocks.forEach(b => {
    rotatedCorners(b).forEach(p => {
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x);
      maxY = Math.max(maxY, p.y);
    });
  });
  if (!Number.isFinite(minX)) return null;
  return {
    x: minX - pad,
    y: minY - pad,
    w: (maxX - minX) + pad * 2,
    h: (maxY - minY) + pad * 2
  };
}

function worldSize() {
  const stageW = stageEl.clientWidth;
  const stageH = stageEl.clientHeight;
  let maxX = 0, maxY = 0;
  doc.state.blocks.forEach(b => {
    rotatedCorners(b).forEach(p => {
      maxX = Math.max(maxX, p.x);
      maxY = Math.max(maxY, p.y);
    });
  });
  doc.state.edges.forEach(e => {
    const g = edgeGeometry(e);
    if (!g) return;
    maxX = Math.max(maxX, g.mid.x + 90);
    maxY = Math.max(maxY, g.mid.y + 20);
  });
  const minW = stageW / view.zoom + 220;
  const minH = stageH / view.zoom + 220;
  const w = Math.ceil(Math.max(minW, maxX + WORLD_PAD) / GRID) * GRID;
  const h = Math.ceil(Math.max(minH, maxY + WORLD_PAD) / GRID) * GRID;
  return { w, h };
}

function layoutWorld() {
  const { w, h } = worldSize();
  const gridStep = view.zoom < 0.35 ? GRID * 5 : view.zoom < 0.6 ? GRID * 2 : GRID;
  worldEl.style.width = w + 'px';
  worldEl.style.height = h + 'px';
  worldEl.style.setProperty('--grid-step', gridStep + 'px');
  worldEl.style.setProperty('--inv', (1 / view.zoom).toFixed(4));
  sizerEl.style.width = (w * view.zoom) + 'px';
  sizerEl.style.height = (h * view.zoom) + 'px';
  worldEl.style.transform = `scale(${view.zoom})`;
}

/** Extends the scrollable canvas while a block is dragged past the current edge. */
function growWorldIfNeeded() {
  const { w, h } = worldSize();
  if (w > (parseFloat(worldEl.style.width) || 0) + 1 ||
      h > (parseFloat(worldEl.style.height) || 0) + 1) {
    layoutWorld();
  }
}

/* ------------------------------------------------------------------ */
/* blocks                                                             */
/* ------------------------------------------------------------------ */

function esc(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildNode(block) {
  const selected = doc.selection.blockIds.includes(block.id);
  const def = typeDefinition(block.type);
  const isComment = def.shapeKey === 'comment';
  const el = document.createElement('div');
  el.className = 'node' + (selected ? ' selected' : '') + (isComment ? ' comment' : '');
  el.dataset.id = block.id;
  // Everything a block shows is user data: the i18n pass must not touch its text or tooltip.
  el.dataset.i18nSkip = '';
  el.style.width = block.w + 'px';
  el.style.height = block.h + 'px';
  el.style.transform = `translate(${block.x}px, ${block.y}px) rotate(${block.angle || 0}deg)`;
  const tipParts = [block.title, block.description];
  fieldDefsForType(block.type).forEach(f => {
    const v = fieldValue(block, f.id);
    if (v) tipParts.push(`${f.name}: ${v}`);
  });
  el.title = tipParts.filter(Boolean).join('\n');

  if (!isComment) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'shape');
    svg.setAttribute('width', block.w);
    svg.setAttribute('height', block.h);
    svg.setAttribute('viewBox', `0 0 ${block.w} ${block.h}`);
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('class', 'shape-body');
    path.setAttribute('d', def.shape.path(block.w, block.h));
    path.style.fill = block.fill && block.fill !== 'transparent' ? block.fill : '#ffffff';
    const stroke = blockStroke(block);
    if (stroke) path.style.stroke = stroke;
    svg.appendChild(path);
    el.appendChild(svg);
  }

  const ink = def.shape.ink(block.w, block.h);
  const text = document.createElement('div');
  text.className = 'node-text';
  text.style.left = ink.x + 'px';
  text.style.top = ink.y + 'px';
  text.style.width = ink.w + 'px';
  text.style.height = ink.h + 'px';
  if (block.title && builtInVisible(block.type, 'title')) {
    const title = document.createElement('div');
    title.className = 'node-title';
    title.textContent = block.title;
    text.appendChild(title);
  }
  if (block.description && builtInVisible(block.type, 'description')) {
    const desc = document.createElement('div');
    desc.className = 'node-desc';
    desc.textContent = block.description;
    text.appendChild(desc);
  }
  fieldDefsForType(block.type).forEach(f => {
    if (!fieldVisible(block.type, f.id)) return;
    appendFieldContent(text, block, f);
  });
  el.appendChild(text);

  el.insertAdjacentHTML('beforeend', `
    <div class="select-box"></div>
    <div class="rotator" data-role="rotate"></div>
    <div class="handle" data-dir="nw"></div>
    <div class="handle" data-dir="n"></div>
    <div class="handle" data-dir="ne"></div>
    <div class="handle" data-dir="e"></div>
    <div class="handle" data-dir="se"></div>
    <div class="handle" data-dir="s"></div>
    <div class="handle" data-dir="sw"></div>
    <div class="handle" data-dir="w"></div>
    <div class="port" data-side="n"></div>
    <div class="port" data-side="e"></div>
    <div class="port" data-side="s"></div>
    <div class="port" data-side="w"></div>
  `);
  return el;
}

function renderNodes() {
  const frag = document.createDocumentFragment();
  doc.state.blocks.forEach(block => frag.appendChild(buildNode(block)));
  blockLayerEl.replaceChildren(frag);
  fitAllNodeText();
}

/** Shrinks label type until it fits the shape's ink box, mirroring PNG export. */
function fitNodeText(el, block) {
  const text = el.querySelector('.node-text');
  if (!text) return;
  const def = typeDefinition(block.type);
  const ink = def.shape.ink(block.w, block.h);
  const title = text.querySelector('.node-title');
  const desc = text.querySelector('.node-desc');
  const isComment = def.shapeKey === 'comment';
  const baseTitle = isComment ? 14 : 13;
  const baseDesc = isComment ? 12 : 11;
  let titleSize = baseTitle;
  let descSize = baseDesc;
  if (title) title.style.fontSize = titleSize + 'px';
  if (desc) desc.style.fontSize = descSize + 'px';
  let guard = 0;
  while (text.scrollHeight > ink.h + 1 && guard < 12 &&
    (titleSize > 8 || descSize > 8)) {
    if (titleSize > 8) titleSize -= 1;
    if (descSize > 8) descSize -= 1;
    if (title) title.style.fontSize = titleSize + 'px';
    if (desc) desc.style.fontSize = descSize + 'px';
    guard++;
  }
}

function fitAllNodeText() {
  blockLayerEl.querySelectorAll('.node').forEach(el => {
    const block = blockById(el.dataset.id);
    if (block) fitNodeText(el, block);
  });
}

function updateNodeTransforms(ids) {
  const set = new Set(ids);
  blockLayerEl.querySelectorAll('.node').forEach(el => {
    if (!set.has(el.dataset.id)) return;
    const block = blockById(el.dataset.id);
    if (!block) return;
    el.style.width = block.w + 'px';
    el.style.height = block.h + 'px';
    el.style.transform = `translate(${block.x}px, ${block.y}px) rotate(${block.angle || 0}deg)`;
  });
}

/* ------------------------------------------------------------------ */
/* field content on the canvas                                        */
/* ------------------------------------------------------------------ */

/**
 * Renders one extra field into the block's text box. Kept in render.js because the PNG
 * exporter mirrors the same values with canvas calls.
 */
function appendFieldContent(container, block, def) {
  const kind = fieldKind(def);
  const value = fieldRawValue(block, def);

  if (kind === 'image') {
    if (!value) return;
    const img = document.createElement('img');
    img.className = 'node-field-image';
    img.src = value;
    img.alt = def.name;
    container.appendChild(img);
    return;
  }

  if (kind === 'list') {
    const names = value.map(id => optionById(def, id)).filter(Boolean).map(o => o.name);
    if (!names.length) return;
    container.appendChild(fieldRow(def.name, names.join(', ')));
    return;
  }

  if (kind === 'list-image') {
    const options = value.map(id => optionById(def, id)).filter(Boolean);
    if (!options.length) return;
    if (!options.some(o => o.image)) {
      container.appendChild(fieldRow(def.name, options.map(o => o.name).join(', ')));
      return;
    }
    const wrap = document.createElement('div');
    wrap.className = 'node-field node-field-chips';
    wrap.appendChild(fieldNameSpan(def.name));
    const list = document.createElement('span');
    list.className = 'node-chip-list';
    options.forEach(o => list.appendChild(fieldChip(o.name, o.image)));
    wrap.appendChild(list);
    container.appendChild(wrap);
    return;
  }

  if (kind === 'list-image-qty') {
    const rows = value
      .map(row => ({ option: optionById(def, row.option), qty: row.qty }))
      .filter(row => row.option);
    if (!rows.length) return;
    const wrap = document.createElement('div');
    wrap.className = 'node-field node-field-recipe';
    wrap.appendChild(fieldNameSpan(def.name));
    const list = document.createElement('span');
    list.className = 'node-chip-list';
    rows.forEach(row => list.appendChild(fieldChip(
      row.qty ? `${row.option.name} × ${row.qty}` : row.option.name,
      row.option.image
    )));
    wrap.appendChild(list);
    container.appendChild(wrap);
    return;
  }

  if (kind === 'list-custom') {
    const attrs = def.attrs || [];
    if (!value.length || !attrs.length) return;
    const wrap = document.createElement('div');
    wrap.className = 'node-field node-field-custom';
    wrap.appendChild(fieldNameSpan(def.name));
    const list = document.createElement('span');
    list.className = 'node-custom-rows';
    value.forEach(row => {
      const parts = attrs
        .map(attr => {
          const raw = attrValue(row, attr);
          if (!raw) return null;
          return { image: attrType(attr) === 'image' ? raw : '', label: attrType(attr) === 'image' ? '' : raw };
        })
        .filter(Boolean);
      if (!parts.length) return;
      const line = document.createElement('span');
      line.className = 'node-custom-row';
      parts.forEach((part, i) => {
        if (i) line.appendChild(fieldSeparator());
        if (part.image) {
          const img = document.createElement('img');
          img.src = part.image;
          img.alt = '';
          line.appendChild(img);
        } else {
          line.appendChild(document.createTextNode(part.label));
        }
      });
      list.appendChild(line);
    });
    wrap.appendChild(list);
    container.appendChild(wrap);
    return;
  }

  const text = typeof value === 'string' ? value : '';
  if (text) container.appendChild(fieldRow(def.name, text));
}

function fieldSeparator() {
  const sep = document.createElement('span');
  sep.className = 'node-field-sep';
  sep.textContent = ' · ';
  return sep;
}

function fieldNameSpan(name) {
  const key = document.createElement('span');
  key.className = 'node-field-name';
  key.textContent = name + ': ';
  return key;
}

function fieldRow(name, text) {
  const row = document.createElement('div');
  row.className = 'node-field';
  row.appendChild(fieldNameSpan(name));
  row.appendChild(document.createTextNode(text));
  return row;
}

function fieldChip(label, image) {
  const chip = document.createElement('span');
  chip.className = 'node-chip';
  if (image) {
    const img = document.createElement('img');
    img.src = image;
    img.alt = '';
    chip.appendChild(img);
  }
  chip.appendChild(document.createTextNode(label));
  return chip;
}

/* ------------------------------------------------------------------ */
/* edges                                                              */
/* ------------------------------------------------------------------ */

function bezierPoint(p0, p1, p2, p3, t) {
  const mt = 1 - t;
  return {
    x: mt * mt * mt * p0.x + 3 * mt * mt * t * p1.x + 3 * mt * t * t * p2.x + t * t * t * p3.x,
    y: mt * mt * mt * p0.y + 3 * mt * mt * t * p1.y + 3 * mt * t * t * p2.y + t * t * t * p3.y
  };
}

function edgeGeometry(edge) {
  const from = blockById(edge.from);
  const to = blockById(edge.to);
  if (!from || !to) return null;
  const a = anchorOf(from, edge.fromSide);
  const b = anchorOf(to, edge.toSide);
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  const k = clamp(dist * 0.42, 34, 190);
  const c1 = { x: a.x + a.nx * k, y: a.y + a.ny * k };
  const c2 = { x: b.x + b.nx * k, y: b.y + b.ny * k };
  return {
    a, b, c1, c2,
    path: `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} C ${c1.x.toFixed(1)} ${c1.y.toFixed(1)} ${c2.x.toFixed(1)} ${c2.y.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`,
    mid: bezierPoint(a, c1, c2, b, 0.5)
  };
}

function edgeMarkers(edge, selected) {
  const suffix = selected ? '-sel' : '';
  const ref = `url(#arrow${suffix})`;
  const useStart = edge.direction === 'backward' || edge.direction === 'both';
  const useEnd = edge.direction === 'forward' || edge.direction === 'both';
  return `${useStart ? ` marker-start="${ref}"` : ''}${useEnd ? ` marker-end="${ref}"` : ''}`;
}

function renderEdges() {
  const defs = `
    <defs>
      <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7"
        orient="auto-start-reverse" markerUnits="strokeWidth">
        <path d="M 0 0 L 10 5 L 0 10 z" fill="#334155"></path>
      </marker>
      <marker id="arrow-sel" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7"
        orient="auto-start-reverse" markerUnits="strokeWidth">
        <path d="M 0 0 L 10 5 L 0 10 z" fill="#16b364"></path>
      </marker>
    </defs>`;

  const body = doc.state.edges.map(edge => {
    const g = edgeGeometry(edge);
    if (!g) return '';
    const selected = doc.selection.edgeId === edge.id;
    const cls = selected ? 'edge-line selected' : 'edge-line';
    let out = `<g data-edge="${esc(edge.id)}" data-i18n-skip>`
      + `<path class="edge-hit" d="${g.path}" data-role="edge-hit" data-id="${esc(edge.id)}"></path>`
      + `<path class="${cls}" d="${g.path}"${edgeMarkers(edge, selected)}></path>`;
    if (edge.label) {
      const w = Math.max(26, edge.label.length * 6.6 + 14);
      out += `<rect class="edge-label-bg${selected ? ' selected' : ''}" x="${(g.mid.x - w / 2).toFixed(1)}" y="${(g.mid.y - 10).toFixed(1)}" width="${w.toFixed(1)}" height="20" rx="5"></rect>`
        + `<text class="edge-label" x="${g.mid.x.toFixed(1)}" y="${g.mid.y.toFixed(1)}">${esc(edge.label)}</text>`;
    }
    return out + '</g>';
  }).join('');

  edgeLayerEl.innerHTML = defs + body;
}

/* ------------------------------------------------------------------ */
/* overlay (marquee, drag-connect preview, alignment guides)          */
/* ------------------------------------------------------------------ */

function renderOverlay() {
  const o = ui.overlay;
  let out = '';
  if (o.marquee) {
    out += `<rect class="marquee" x="${o.marquee.x}" y="${o.marquee.y}" width="${o.marquee.w}" height="${o.marquee.h}"></rect>`;
  }
  if (o.temp) {
    const t = o.temp;
    out += `<path class="edge-temp" d="M ${t.x1} ${t.y1} L ${t.x2} ${t.y2}"></path>`;
    out += `<circle cx="${t.x1}" cy="${t.y1}" r="4" fill="#0ea5e9"></circle>`;
  }
  o.guides.forEach(g => {
    out += `<line class="snap-guide" x1="${g.x1}" y1="${g.y1}" x2="${g.x2}" y2="${g.y2}"></line>`;
  });
  overlayLayerEl.innerHTML = out;
}

/* ------------------------------------------------------------------ */
/* selection-only render (keeps DOM nodes alive mid-interaction)       */
/* ------------------------------------------------------------------ */

function renderSelection() {
  blockLayerEl.querySelectorAll('.node').forEach(el => {
    el.classList.toggle('selected', doc.selection.blockIds.includes(el.dataset.id));
  });
  renderEdges();
  renderOverlay();
  if (typeof syncInspector === 'function') syncInspector();
  if (typeof updateStatusBar === 'function') updateStatusBar();
}

/* ------------------------------------------------------------------ */
/* full render                                                        */
/* ------------------------------------------------------------------ */

function renderAll() {
  layoutWorld();
  renderNodes();
  renderEdges();
  renderOverlay();
  if (typeof syncInspector === 'function') syncInspector();
  if (typeof updateStatusBar === 'function') updateStatusBar();
  if (typeof updateHistoryButtons === 'function') updateHistoryButtons();
}
