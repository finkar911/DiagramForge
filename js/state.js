'use strict';

/**
 * Diagram document + history.
 *
 * Document shape:
 *   { version: 1, name, view: {zoom, scrollX, scrollY}, blocks: [...], edges: [...] }
 */
const STORAGE_KEY = 'diagram-editor:v1';
const DOC_VERSION = 3;
const MIN_W = 44;
const MIN_H = 30;
const FILLS = ['#ffffff', '#e7f8ef', '#e3f0ff', '#fff4e5', '#fde8e8', '#f2eafd'];

const doc = {
  state: createEmptyDocument(),
  selection: { blockIds: [], edgeId: null },
  history: [],
  future: [],
  dirty: false,
  savedAt: ''
};

function createEmptyDocument(name) {
  return {
    version: DOC_VERSION,
    name: name || 'Новая схема',
    view: { zoom: 1, scrollX: 0, scrollY: 0 },
    blockTypes: [],
    fieldDefs: [],
    fieldDisplay: {},
    blocks: [],
    edges: []
  };
}

function uid(prefix) {
  const rnd = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}${rnd}`;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function round1(value) {
  return Math.round(value * 10) / 10;
}

/* ------------------------------------------------------------------ */
/* queries                                                             */
/* ------------------------------------------------------------------ */

function blockById(id) {
  return doc.state.blocks.find(b => b.id === id) || null;
}

function edgeById(id) {
  return doc.state.edges.find(e => e.id === id) || null;
}

function customTypeById(id) {
  return doc.state.blockTypes.find(t => t.id === id) || null;
}

/**
 * Resolves a block's `type` (built-in shape key or custom type id) to the geometry
 * that has to be drawn, plus the palette label and the custom type record if any.
 */
function typeDefinition(typeKey) {
  const custom = customTypeById(typeKey);
  if (custom) {
    const shapeKey = SHAPES[custom.shape] ? custom.shape : 'process';
    return { shapeKey, shape: SHAPES[shapeKey], label: custom.name, custom };
  }
  const shapeKey = SHAPES[typeKey] ? typeKey : 'process';
  return { shapeKey, shape: SHAPES[shapeKey], label: SHAPES[shapeKey].label, custom: null };
}

/** Border colour for a block: its own override, then its custom type, then the default. */
function blockStroke(block) {
  if (block.stroke) return block.stroke;
  const custom = customTypeById(block.type);
  return custom ? custom.stroke : '';
}

function fieldDefsForType(typeKey) {
  return doc.state.fieldDefs.filter(f => f.type === typeKey);
}

/**
 * Field kinds:
 *   text            plain string
 *   image           one image (data URL) shown under the description
 *   list            one or more option ids, text list
 *   list-image      one or more option ids, each with its own picture
 *   list-image-qty  option id + quantity rows (recipe ingredients)
 *   list-custom     rows with user-defined columns (text, number, image), per column
 *                   "editable" and "default" settings
 */
const FIELD_KINDS = {
  text: { label: 'Текст', multi: false, options: false, images: false, qty: false, attrs: false, rows: false, templates: false },
  image: { label: 'Картинка', multi: false, options: false, images: true, qty: false, attrs: false, rows: false, templates: false },
  list: { label: 'Список', multi: true, options: true, images: false, qty: false, attrs: false, rows: false, templates: false },
  'list-image': { label: 'Список с картинками', multi: true, options: true, images: true, qty: false, attrs: false, rows: false, templates: false },
  'list-image-qty': { label: 'Список с картинками и кол-вом', multi: true, options: true, images: true, qty: true, attrs: false, rows: false, templates: false },
  'list-custom': { label: 'Свой список', multi: true, options: false, images: true, qty: false, attrs: true, rows: true, templates: true }
};

const ATTR_TYPES = {
  text: { label: 'Текст' },
  number: { label: 'Число' },
  image: { label: 'Картинка' }
};

function fieldKind(def) {
  return FIELD_KINDS[def && def.kind] ? def.kind : 'text';
}

function attrType(attr) {
  return ATTR_TYPES[attr && attr.type] ? attr.type : 'text';
}

/** Row value for one column of a custom list, falling back to the column default. */
function attrValue(row, attr) {
  const stored = row && row.values ? row.values[attr.id] : undefined;
  if (stored === undefined || stored === null || stored === '') {
    return attrType(attr) === 'image' ? (attr.default || '') : (attr.default || '');
  }
  return String(stored);
}

/** A fresh row with every column pre-filled from its default. */
function newCustomRow(def) {
  const values = {};
  (def.attrs || []).forEach(attr => {
    if (attr.default) values[attr.id] = attr.default;
  });
  return { id: uid('r'), values };
}

/** A row built from a saved template, so one click fills every column at once. */
function customRowFromTemplate(def, template) {
  const row = newCustomRow(def);
  Object.assign(row.values, template && template.values ? template.values : {});
  return row;
}

/** Saved preset of column values for a custom list ("шаблон строки"). */
function addCustomTemplate(def, name, values) {
  if (!def.options) def.options = [];
  const clean = {};
  Object.keys(values || {}).forEach(key => {
    if ((def.attrs || []).some(a => a.id === key) && values[key]) clean[key] = String(values[key]);
  });
  const template = { id: uid('o'), name: name || 'Шаблон', image: '', values: clean };
  def.options.push(template);
  return template;
}

function removeCustomTemplate(def, templateId) {
  if (!def.options) return;
  def.options = def.options.filter(o => o.id !== templateId);
}

/** True when at least one column of the custom list declares a non-empty default. */
function customDefHasDefaults(def) {
  return (def.attrs || []).some(attr => !!attr.default);
}

function normalizeCustomRows(value) {
  if (!Array.isArray(value)) return [];
  return value
    .filter(row => row && typeof row === 'object')
    .map(row => ({
      id: typeof row.id === 'string' && row.id ? row.id : uid('r'),
      values: row.values && typeof row.values === 'object'
        ? Object.fromEntries(Object.keys(row.values).map(k => [k, row.values[k] === undefined || row.values[k] === null ? '' : String(row.values[k])]))
        : {}
    }));
}

/** Normalized value for a field: string | option id | option ids | rows. */
function fieldRawValue(block, def) {
  const raw = block.fields ? block.fields[def.id] : undefined;
  const kind = fieldKind(def);
  if (kind === 'list' || kind === 'list-image') {
    if (Array.isArray(raw)) return raw.filter(id => typeof id === 'string');
    return typeof raw === 'string' && raw ? [raw] : [];
  }
  if (kind === 'list-image-qty') {
    if (!Array.isArray(raw)) return [];
    return raw
      .filter(row => row && typeof row.option === 'string')
      .map(row => ({ option: row.option, qty: row.qty === undefined || row.qty === null ? '' : String(row.qty) }));
  }
  if (kind === 'list-custom') {
    return normalizeCustomRows(raw).map(row => ({ ...row, values: { ...row.values } }));
  }
  return typeof raw === 'string' ? raw : '';
}

function isFieldEmpty(value) {
  if (Array.isArray(value)) {
    if (value.length === 0) return true;
    return value.every(row => {
      if (typeof row !== 'object' || !row) return !row;
      if (row.option !== undefined) return !row.option || !String(row.qty || '').trim();
      const values = row.values || {};
      return !Object.keys(values).some(k => String(values[k] || '').trim());
    });
  }
  return !value;
}

/** Human-readable value for tooltips: list ids become option names, never raw ids. */
function fieldValue(block, defId) {
  const def = doc.state.fieldDefs.find(f => f.id === defId);
  if (!def) return '';
  const value = fieldRawValue(block, def);
  if (!Array.isArray(value)) return value;
  const kind = fieldKind(def);
  return value.map(v => {
    if (typeof v !== 'object') {
      const option = kind === 'list' || kind === 'list-image' ? optionById(def, v) : null;
      return option ? option.name : v;
    }
    if (v.option !== undefined) {
      const option = optionById(def, v.option);
      const label = option ? option.name : v.option;
      return v.qty ? `${label} × ${v.qty}` : label;
    }
    return Object.values(v.values || {}).filter(Boolean).join(' · ');
  }).filter(Boolean).join(', ');
}

/** Stores a value in the canonical shape for the field kind; empty values are dropped. */
function setFieldValue(block, defId, value) {
  if (!block.fields) block.fields = {};
  const def = doc.state.fieldDefs.find(f => f.id === defId);
  if (!def) return;
  const kind = fieldKind(def);
  let normalized = value;
  if (kind === 'list' || kind === 'list-image') {
    normalized = Array.isArray(value) ? value.filter(id => typeof id === 'string' && id) : [];
  } else if (kind === 'list-image-qty') {
    normalized = Array.isArray(value)
      ? value
        .filter(row => row && typeof row.option === 'string' && row.option)
        .map(row => ({ option: row.option, qty: row.qty === undefined ? '' : String(row.qty) }))
      : [];
  } else if (kind === 'list-custom') {
    normalized = normalizeCustomRows(value);
  } else {
    normalized = typeof value === 'string' ? value : '';
  }
  if (isFieldEmpty(normalized)) delete block.fields[defId];
  else block.fields[defId] = normalized;
}

/** Visibility of each field on the canvas; toggled per type and applied to all its blocks. */
function fieldVisible(typeKey, defId) {
  const map = doc.state.fieldDisplay[typeKey];
  if (!map || map[defId] === undefined) return true;
  return !!map[defId];
}

function setFieldVisible(typeKey, defId, visible) {
  if (!doc.state.fieldDisplay) doc.state.fieldDisplay = {};
  if (!doc.state.fieldDisplay[typeKey]) doc.state.fieldDisplay[typeKey] = {};
  doc.state.fieldDisplay[typeKey][defId] = !!visible;
}

/** Show/hide the description, title or a field on the canvas for a whole type. */
const BUILT_IN_DISPLAY = { title: true, description: true };
function builtInVisible(typeKey, key) {
  const map = doc.state.fieldDisplay[typeKey];
  if (!map || map[key] === undefined) return true;
  return !!map[key];
}

function setBuiltInVisible(typeKey, key, visible) {
  if (!doc.state.fieldDisplay) doc.state.fieldDisplay = {};
  if (!doc.state.fieldDisplay[typeKey]) doc.state.fieldDisplay[typeKey] = {};
  doc.state.fieldDisplay[typeKey][key] = !!visible;
}

function optionById(def, optionId) {
  return (def.options || []).find(o => o.id === optionId) || null;
}

function addFieldOption(def, name, image) {
  if (!def.options) def.options = [];
  const option = { id: uid('o'), name: name || 'Новый пункт', image: image || '' };
  def.options.push(option);
  return option;
}

function addFieldAttr(def, name, type) {
  if (!def.attrs) def.attrs = [];
  const attr = {
    id: uid('a'),
    name: name || 'Колонка',
    type: ATTR_TYPES[type] ? type : 'text',
    editable: true,
    default: ''
  };
  def.attrs.push(attr);
  return attr;
}

function removeFieldAttr(def, attrId) {
  if (!def.attrs) return;
  def.attrs = def.attrs.filter(a => a.id !== attrId);
  doc.state.blocks.forEach(b => {
    if (!b.fields || !Array.isArray(b.fields[def.id])) return;
    b.fields[def.id].forEach(row => {
      if (row.values) delete row.values[attrId];
    });
  });
}

function removeFieldOption(def, optionId) {
  if (!def.options) return;
  def.options = def.options.filter(o => o.id !== optionId);
  doc.state.blocks.forEach(b => {
    if (!b.fields || b.fields[def.id] === undefined) return;
    const kind = fieldKind(def);
    if (kind === 'list' || kind === 'list-image') {
      const next = fieldRawValue(b, def).filter(id => id !== optionId);
      setFieldValue(b, def.id, next);
    } else if (kind === 'list-image-qty') {
      const next = fieldRawValue(b, def).filter(row => row.option !== optionId);
      setFieldValue(b, def.id, next);
    }
  });
}

function addFieldDef(typeKey, name, kind, multi) {
  const resolved = FIELD_KINDS[kind] ? kind : 'text';
  const def = {
    id: uid('f'),
    type: typeKey,
    name: name || 'Новое поле',
    kind: resolved,
    multi: multi !== false,
    options: [],
    attrs: []
  };
  if (resolved === 'list-custom') {
    // a ready-made shape: two text columns, two numbers, one picture
    addFieldAttr(def, 'Наименование', 'text');
    addFieldAttr(def, 'Описание', 'text');
    addFieldAttr(def, 'Количество', 'number').default = '1';
    addFieldAttr(def, 'Цена', 'number');
    addFieldAttr(def, 'Картинка', 'image');
  }
  doc.state.fieldDefs.push(def);
  return def;
}

function removeFieldDef(defId) {
  doc.state.fieldDefs = doc.state.fieldDefs.filter(f => f.id !== defId);
  doc.state.blocks.forEach(b => {
    if (b.fields) delete b.fields[defId];
  });
  Object.keys(doc.state.fieldDisplay || {}).forEach(typeKey => {
    delete doc.state.fieldDisplay[typeKey][defId];
  });
}

function selectedBlocks() {
  return doc.selection.blockIds.map(blockById).filter(Boolean);
}

function selectBlock(id, additive) {
  if (additive) {
    const i = doc.selection.blockIds.indexOf(id);
    if (i >= 0) doc.selection.blockIds.splice(i, 1);
    else doc.selection.blockIds.push(id);
  } else {
    doc.selection.blockIds = id ? [id] : [];
  }
  doc.selection.edgeId = null;
}

function selectEdge(id) {
  doc.selection.edgeId = id;
  doc.selection.blockIds = [];
}

function clearSelection() {
  doc.selection.blockIds = [];
  doc.selection.edgeId = null;
}

function hasSelection() {
  return doc.selection.blockIds.length > 0 || !!doc.selection.edgeId;
}

/* ------------------------------------------------------------------ */
/* mutations                                                           */
/* ------------------------------------------------------------------ */

function addBlock(type, x, y, overrides) {
  const meta = PALETTE_GROUPS[0].items.find(i => i.type === type);
  const custom = customTypeById(type);
  const size = (meta && meta.default) || (custom ? { w: custom.w, h: custom.h } : { w: 160, h: 72 });
  const def = typeDefinition(type);
  const block = {
    id: uid('b'),
    type,
    x: Math.round(x),
    y: Math.round(y),
    w: size.w,
    h: size.h,
    angle: 0,
    title: custom ? custom.name : (SHAPES[type] ? SHAPES[type].label : 'Блок'),
    description: '',
    fill: custom ? custom.fill : (type === 'comment' ? 'transparent' : '#ffffff'),
    stroke: '',
    fields: {},
    ...overrides
  };
  if (def.shapeKey === 'comment' && !block.fill) block.fill = 'transparent';
  doc.state.blocks.push(block);
  return block;
}

function removeBlocks(ids) {
  const set = new Set(ids);
  doc.state.blocks = doc.state.blocks.filter(b => !set.has(b.id));
  doc.state.edges = doc.state.edges.filter(e => !set.has(e.from) && !set.has(e.to));
  doc.selection.blockIds = doc.selection.blockIds.filter(id => !set.has(id));
}

function removeEdge(id) {
  doc.state.edges = doc.state.edges.filter(e => e.id !== id);
  if (doc.selection.edgeId === id) doc.selection.edgeId = null;
}

function addEdge(from, to, fromSide, toSide) {
  if (!from || !to || from === to) return null;
  const duplicate = doc.state.edges.find(e => e.from === from && e.to === to);
  if (duplicate) return duplicate;
  const edge = {
    id: uid('e'),
    from,
    to,
    fromSide: fromSide || 'e',
    toSide: toSide || 'w',
    direction: 'forward',
    label: ''
  };
  doc.state.edges.push(edge);
  return edge;
}

function duplicateBlocks(ids) {
  const map = new Map();
  const created = [];
  ids.forEach(id => {
    const src = blockById(id);
    if (!src) return;
    const copy = {
      ...src,
      id: uid('b'),
      x: src.x + 32,
      y: src.y + 32,
      title: src.title,
      fields: { ...(src.fields || {}) }
    };
    map.set(src.id, copy.id);
    doc.state.blocks.push(copy);
    created.push(copy.id);
  });
  doc.state.edges
    .filter(e => map.has(e.from) && map.has(e.to))
    .forEach(e => {
      doc.state.edges.push({ ...e, id: uid('e'), from: map.get(e.from), to: map.get(e.to) });
    });
  return created;
}

/* ------------------------------------------------------------------ */
/* history                                                             */
/* ------------------------------------------------------------------ */

function snapshot() {
  return JSON.stringify({
    blockTypes: doc.state.blockTypes,
    fieldDefs: doc.state.fieldDefs,
    fieldDisplay: doc.state.fieldDisplay,
    blocks: doc.state.blocks,
    edges: doc.state.edges
  });
}

function pushHistory() {
  const snap = doc.history.length ? doc.history[doc.history.length - 1] : null;
  const next = snapshot();
  if (snap === next) return;
  doc.history.push(next);
  if (doc.history.length > 120) doc.history.shift();
  doc.future.length = 0;
  doc.dirty = true;
  markStorageDirty();
  if (typeof updateStatusBar === 'function') updateStatusBar();
}

function restoreSnapshot(json) {
  const parsed = JSON.parse(json);
  doc.state.blockTypes = parsed.blockTypes || [];
  doc.state.fieldDefs = parsed.fieldDefs || [];
  doc.state.fieldDisplay = parsed.fieldDisplay || {};
  doc.state.blocks = parsed.blocks;
  doc.state.edges = parsed.edges;
  doc.selection.blockIds = doc.selection.blockIds.filter(id => !!blockById(id));
  if (doc.selection.edgeId && !edgeById(doc.selection.edgeId)) doc.selection.edgeId = null;
}

function undo() {
  if (doc.history.length < 2) return false;
  const current = doc.history.pop();
  doc.future.push(current);
  restoreSnapshot(doc.history[doc.history.length - 1]);
  return true;
}

function redo() {
  if (!doc.future.length) return false;
  const next = doc.future.pop();
  doc.history.push(next);
  restoreSnapshot(next);
  return true;
}

/** Call once a live interaction has finished; stores the new state. */
function commitChange() {
  pushHistory();
}

/* ------------------------------------------------------------------ */
/* persistence                                                         */
/* ------------------------------------------------------------------ */

function resetHistory() {
  doc.history = [snapshot()];
  doc.future = [];
}

function toSerializable() {
  const liveZoom = typeof view !== 'undefined' ? view.zoom : doc.state.view.zoom;
  return {
    version: DOC_VERSION,
    name: doc.state.name,
    view: { zoom: round1(liveZoom * 1000) / 1000, scrollX: Math.round(doc.state.view.scrollX || 0), scrollY: Math.round(doc.state.view.scrollY || 0) },
    blockTypes: doc.state.blockTypes.map(t => ({
      id: t.id,
      name: t.name,
      shape: t.shape,
      fill: t.fill,
      stroke: t.stroke,
      w: round1(t.w),
      h: round1(t.h)
    })),
    fieldDefs: doc.state.fieldDefs.map(f => ({
      id: f.id,
      type: f.type,
      name: f.name,
      kind: fieldKind(f),
      multi: f.multi !== false,
      options: (f.options || []).map(o => {
        const entry = { id: o.id, name: o.name, image: o.image || '' };
        if (fieldKind(f) === 'list-custom') {
          const values = {};
          Object.keys(o.values || {}).forEach(k => {
            if ((f.attrs || []).some(a => a.id === k) && o.values[k] !== '' && o.values[k] !== undefined) {
              values[k] = String(o.values[k]);
            }
          });
          entry.values = values;
        }
        return entry;
      }),
      attrs: (f.attrs || []).map(a => ({
        id: a.id,
        name: a.name,
        type: attrType(a),
        editable: a.editable !== false,
        default: a.default === undefined || a.default === null ? '' : String(a.default)
      }))
    })),
    fieldDisplay: doc.state.fieldDisplay,
    blocks: doc.state.blocks.map(b => ({
      id: b.id,
      type: b.type,
      x: round1(b.x),
      y: round1(b.y),
      w: round1(b.w),
      h: round1(b.h),
      angle: round1(b.angle || 0),
      title: b.title,
      description: b.description,
      fill: b.fill,
      stroke: b.stroke || '',
      fields: { ...(b.fields || {}) }
    })),
    edges: doc.state.edges.map(e => ({
      id: e.id,
      from: e.from,
      to: e.to,
      fromSide: e.fromSide,
      toSide: e.toSide,
      direction: e.direction,
      label: e.label
    }))
  };
}

function loadDocument(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('Файл не содержит объект схемы');

  const typeIds = new Set();
  const cleanTypes = (Array.isArray(raw.blockTypes) ? raw.blockTypes : []).map((t, i) => {
    let id = typeof t.id === 'string' && t.id ? t.id : `ct_${i}`;
    if (SHAPES[id]) id = `ct_${i}_${id}`;   // never shadow a built-in shape key
    while (typeIds.has(id)) id += '_';
    typeIds.add(id);
    return {
      id,
      name: typeof t.name === 'string' && t.name ? t.name : 'Свой блок',
      shape: SHAPES[t.shape] ? t.shape : 'process',
      fill: typeof t.fill === 'string' && t.fill ? t.fill : '#ffffff',
      stroke: typeof t.stroke === 'string' ? t.stroke : '#2f3b47',
      w: Math.max(MIN_W, Number.isFinite(t.w) ? t.w : 168),
      h: Math.max(MIN_H, Number.isFinite(t.h) ? t.h : 72)
    };
  });

  const fieldIds = new Set();
  const cleanFields = (Array.isArray(raw.fieldDefs) ? raw.fieldDefs : []).map((f, i) => {
    let id = typeof f.id === 'string' && f.id ? f.id : `f_${i}`;
    while (fieldIds.has(id)) id += '_';
    fieldIds.add(id);
    const type = typeof f.type === 'string' && (SHAPES[f.type] || typeIds.has(f.type)) ? f.type : 'process';
    const kind = FIELD_KINDS[f.kind] ? f.kind : 'text';
    const attrIds = new Set();
    const attrs = (FIELD_KINDS[kind].attrs && Array.isArray(f.attrs) ? f.attrs : []).map((a, j) => {
      let aid = typeof a.id === 'string' && a.id ? a.id : `a_${i}_${j}`;
      while (attrIds.has(aid)) aid += '_';
      attrIds.add(aid);
      return {
        id: aid,
        name: typeof a.name === 'string' && a.name ? a.name : 'Колонка',
        type: attrType(a),
        editable: a.editable !== false,
        default: a.default === undefined || a.default === null ? '' : String(a.default)
      };
    });
    const optionIds = new Set();
    const keepsOptions = FIELD_KINDS[kind].options || FIELD_KINDS[kind].templates;
    const options = (keepsOptions && Array.isArray(f.options) ? f.options : []).map((o, j) => {
      let oid = typeof o.id === 'string' && o.id ? o.id : `o_${i}_${j}`;
      while (optionIds.has(oid)) oid += '_';
      optionIds.add(oid);
      const option = {
        id: oid,
        name: typeof o.name === 'string' && o.name ? o.name : 'Пункт',
        image: typeof o.image === 'string' ? o.image : ''
      };
      if (kind === 'list-custom') {
        const values = {};
        if (o.values && typeof o.values === 'object') {
          Object.keys(o.values).forEach(key => {
            if (!attrIds.has(key)) return;
            const value = o.values[key];
            if (value !== '' && value !== undefined && value !== null) values[key] = String(value);
          });
        }
        option.values = values;
      }
      return option;
    });
    return {
      id,
      type,
      name: typeof f.name === 'string' && f.name ? f.name : 'Поле',
      kind,
      multi: f.multi !== false,
      options,
      attrs
    };
  });

  const fieldById = new Map(cleanFields.map(f => [f.id, f]));
  const blocks = Array.isArray(raw.blocks) ? raw.blocks : [];
  const edges = Array.isArray(raw.edges) ? raw.edges : [];
  const ids = new Set();
  const cleanBlocks = blocks.map((b, i) => {
    let type = typeof b.type === 'string' ? b.type : 'process';
    if (!SHAPES[type] && !typeIds.has(type)) type = 'process';
    let id = typeof b.id === 'string' && b.id ? b.id : `b_${i}`;
    while (ids.has(id)) id += '_';
    ids.add(id);
    const fields = {};
    if (b.fields && typeof b.fields === 'object') {
      Object.keys(b.fields).forEach(key => {
        const def = fieldById.get(key);
        if (!def) return;
        const kind = fieldKind(def);
        const raw = b.fields[key];
        if (kind === 'list' || kind === 'list-image') {
          const list = Array.isArray(raw) ? raw : (typeof raw === 'string' && raw ? [raw] : []);
          const valid = list.filter(oid => def.options.some(o => o.id === oid));
          if (valid.length) fields[key] = def.multi ? valid : valid.slice(0, 1);
        } else if (kind === 'list-image-qty') {
          if (!Array.isArray(raw)) return;
          const rows = raw
            .filter(row => row && def.options.some(o => o.id === row.option))
            .map(row => ({ option: row.option, qty: row.qty === undefined || row.qty === null ? '' : String(row.qty) }));
          if (rows.length) fields[key] = rows;
        } else if (kind === 'list-custom') {
          const rows = normalizeCustomRows(raw)
            .map(row => {
              const values = {};
              Object.keys(row.values).forEach(attrId => {
                if (!def.attrs.some(a => a.id === attrId)) return;
                const value = String(row.values[attrId] || '');
                if (value) values[attrId] = value;
              });
              return { id: row.id, values };
            })
            .filter(row => Object.keys(row.values).length);
          if (rows.length) fields[key] = rows;
        } else if (typeof raw === 'string' && raw) {
          fields[key] = raw;
        }
      });
    }
    return {
      id,
      type,
      x: Number.isFinite(b.x) ? b.x : 40,
      y: Number.isFinite(b.y) ? b.y : 40,
      w: Math.max(MIN_W, Number.isFinite(b.w) ? b.w : 160),
      h: Math.max(MIN_H, Number.isFinite(b.h) ? b.h : 72),
      angle: Number.isFinite(b.angle) ? b.angle : 0,
      title: typeof b.title === 'string' ? b.title : typeDefinition(type).label,
      description: typeof b.description === 'string' ? b.description : '',
      fill: typeof b.fill === 'string' ? b.fill : '#ffffff',
      stroke: typeof b.stroke === 'string' ? b.stroke : '',
      fields
    };
  });

  const knownTypes = new Set([...Object.keys(SHAPES), ...typeIds]);
  const knownFields = new Set(cleanFields.map(f => f.id));
  const fieldDisplay = {};
  if (raw.fieldDisplay && typeof raw.fieldDisplay === 'object') {
    Object.keys(raw.fieldDisplay).forEach(typeKey => {
      if (!knownTypes.has(typeKey)) return;
      const map = raw.fieldDisplay[typeKey];
      if (!map || typeof map !== 'object') return;
      const entry = {};
      Object.keys(map).forEach(key => {
        if (key === 'title' || key === 'description' || knownFields.has(key)) entry[key] = !!map[key];
      });
      if (Object.keys(entry).length) fieldDisplay[typeKey] = entry;
    });
  }
  const cleanEdges = edges
    .filter(e => ids.has(e.from) && ids.has(e.to) && e.from !== e.to)
    .map((e, i) => ({
      id: typeof e.id === 'string' && e.id ? e.id : `e_${i}`,
      from: e.from,
      to: e.to,
      fromSide: ['n', 'e', 's', 'w'].includes(e.fromSide) ? e.fromSide : 'e',
      toSide: ['n', 'e', 's', 'w'].includes(e.toSide) ? e.toSide : 'w',
      direction: ['forward', 'backward', 'both', 'none'].includes(e.direction) ? e.direction : 'forward',
      label: typeof e.label === 'string' ? e.label : ''
    }));

  doc.state = {
    version: DOC_VERSION,
    name: typeof raw.name === 'string' && raw.name ? raw.name : 'Схема',
    view: {
      zoom: Number.isFinite(raw.view && raw.view.zoom) ? clamp(raw.view.zoom, 0.2, 3) : 1,
      scrollX: Number.isFinite(raw.view && raw.view.scrollX) ? raw.view.scrollX : 0,
      scrollY: Number.isFinite(raw.view && raw.view.scrollY) ? raw.view.scrollY : 0
    },
    blockTypes: cleanTypes,
    fieldDefs: cleanFields,
    fieldDisplay,
    blocks: cleanBlocks,
    edges: cleanEdges
  };
  clearSelection();
  doc.dirty = false;
  resetHistory();
}

/* ------------------------------------------------------------------ */
/* autosave                                                           */
/* ------------------------------------------------------------------ */

const AUTOSAVE_INTERVAL_MS = 10000;
const AUTOSAVE_DEBOUNCE_MS = 1200;

const autosave = {
  pending: false,
  timer: 0,
  interval: 0
};

function markStorageDirty() {
  autosave.pending = true;
  if (autosave.timer) return;
  autosave.timer = setTimeout(() => {
    autosave.timer = 0;
    flushToLocalStorage();
  }, AUTOSAVE_DEBOUNCE_MS);
}

/** Writes the document now, if anything changed since the last write. */
function flushToLocalStorage() {
  if (!autosave.pending) return false;
  autosave.pending = false;
  if (typeof captureView === 'function') captureView();
  try {
    const payload = toSerializable();
    payload.savedAt = new Date().toISOString();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    doc.savedAt = payload.savedAt;
    if (typeof updateAutosaveStatus === 'function') updateAutosaveStatus(doc.savedAt);
    return true;
  } catch (err) {
    /* quota or file:// restrictions: keep the flag so a later tick can retry */
    autosave.pending = true;
    if (typeof updateAutosaveStatus === 'function') updateAutosaveStatus('', true);
    return false;
  }
}

function saveToLocalStorage() {
  markStorageDirty();
}

/** Runs once a second from boot: a plain 10 s flush for anything still pending. */
function startAutosave() {
  if (autosave.interval) return;
  autosave.interval = setInterval(() => {
    if (autosave.pending) flushToLocalStorage();
  }, AUTOSAVE_INTERVAL_MS);

  // Closing a tab, navigating away or hiding it on mobile: write right away.
  window.addEventListener('beforeunload', () => flushToLocalStorage());
  window.addEventListener('pagehide', () => flushToLocalStorage());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushToLocalStorage();
  });
}

function loadFromLocalStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    loadDocument(parsed);
    doc.savedAt = typeof parsed.savedAt === 'string' ? parsed.savedAt : '';
    autosave.pending = false;
    return true;
  } catch (err) {
    return false;
  }
}
