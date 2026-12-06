'use strict';

const paletteEl = document.getElementById('palette');
const nameInput = document.getElementById('diagram-name');
const inspEmpty = document.getElementById('insp-empty');
const inspBlock = document.getElementById('insp-block');
const inspEdge = document.getElementById('insp-edge');
const inspTitle = document.getElementById('insp-title');
const inspDesc = document.getElementById('insp-desc');
const inspType = document.getElementById('insp-type');
const inspId = document.getElementById('insp-id');
const inspX = document.getElementById('insp-x');
const inspY = document.getElementById('insp-y');
const inspW = document.getElementById('insp-w');
const inspH = document.getElementById('insp-h');
const inspAngle = document.getElementById('insp-angle');
const swatchesEl = document.getElementById('swatches');
const edgeDir = document.getElementById('edge-dir');
const edgeLabel = document.getElementById('edge-label');
const edgeNote = document.getElementById('edge-note');
const fileInput = document.getElementById('file-input');

/* ------------------------------------------------------------------ */
/* palette                                                             */
/* ------------------------------------------------------------------ */

const PALETTE_STATE_KEY = 'diagram-editor:palette';

function readPaletteState() {
  try {
    const raw = localStorage.getItem(PALETTE_STATE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (err) {
    return {};
  }
}

function writePaletteState(state) {
  try {
    localStorage.setItem(PALETTE_STATE_KEY, JSON.stringify(state));
  } catch (err) {
    /* best effort */
  }
}

/** Collapsible palette group; `key` remembers the open/closed choice between sessions. */
function paletteSection(key, title, buildBody) {
  const state = readPaletteState();
  const section = document.createElement('section');
  section.className = 'pal-section';
  section.dataset.key = key;

  const collapsed = state[key] === 'closed';
  section.classList.toggle('collapsed', collapsed);

  const head = document.createElement('button');
  head.type = 'button';
  head.className = 'pal-head';
  head.setAttribute('aria-expanded', String(!collapsed));
  head.innerHTML = '<svg class="pal-chevron" viewBox="0 0 12 12" aria-hidden="true">'
    + '<path d="M3 4.5 L6 7.5 L9 4.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>'
    + `<span>${title}</span>`;

  const body = document.createElement('div');
  body.className = 'pal-body';
  buildBody(body);

  head.addEventListener('click', () => {
    const nowCollapsed = !section.classList.contains('collapsed');
    section.classList.toggle('collapsed', nowCollapsed);
    head.setAttribute('aria-expanded', String(!nowCollapsed));
    const next = readPaletteState();
    next[key] = nowCollapsed ? 'closed' : 'open';
    writePaletteState(next);
  });

  section.appendChild(head);
  section.appendChild(body);
  return section;
}

function buildPalette() {
  const frag = document.createDocumentFragment();

  frag.appendChild(paletteSection('shapes', 'Фигуры блок-схемы', body => {
    PALETTE_GROUPS.forEach(group => {
      group.items.forEach(item => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pal-item';
        btn.dataset.type = item.type;
        btn.title = `${SHAPES[item.type].label} — перетащите на поле или нажмите ${item.hotkey}`;
        btn.innerHTML = paletteIcon(item.type)
          + `<span class="pal-label">${SHAPES[item.type].label}</span>`
          + `<span class="kbd">${item.hotkey}</span>`;
        btn.addEventListener('click', () => addBlockAtViewportCenter(item.type));
        makePaletteDraggable(btn, item.type);
        body.appendChild(btn);
      });
    });
  }));

  frag.appendChild(paletteSection('custom', 'Свои блоки', body => {
    buildCustomTypesInto(body);
  }));

  frag.appendChild(paletteSection('menu', 'Меню', body => {
    [
      { label: 'Сохранить схему (JSON)', icon: 'save', action: () => saveJSON() },
      { label: 'Сохранить схему (MD)', icon: 'md', action: () => saveMarkdown() },
      { label: 'Сохранить схему (PNG)', icon: 'png', action: () => savePNG() },
      { label: 'Загрузить схему', icon: 'open', action: () => openLoadDialog() },
      { label: 'Скиллы для агентов', icon: 'skill', action: () => openSkillsDialog() }
    ].forEach(entry => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pal-action';
      btn.innerHTML = `${paletteActionIcon(entry.icon)}<span>${entry.label}</span>`;
      btn.addEventListener('click', entry.action);
      body.appendChild(btn);
    });
  }));

  paletteEl.replaceChildren(frag);
}

/** Palette rows for the diagram's custom types plus the "add" button. */
function buildCustomTypesInto(wrap) {
  if (!doc.state.blockTypes.length) {
    const empty = document.createElement('p');
    empty.className = 'pal-empty';
    empty.textContent = 'Пока нет своих блоков.';
    wrap.appendChild(empty);
  }

  doc.state.blockTypes.forEach(type => {
    const row = document.createElement('div');
    row.className = 'pal-row';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pal-item custom';
    btn.dataset.type = type.id;
    btn.title = `${type.name} — перетащите на поле`;
    btn.innerHTML = customPaletteIcon(type)
      + `<span class="pal-label">${esc(type.name)}</span>`;
    btn.addEventListener('click', () => addBlockAtViewportCenter(type.id));
    makePaletteDraggable(btn, type.id);
    row.appendChild(btn);

    const edit = document.createElement('button');
    edit.type = 'button';
    edit.className = 'pal-edit';
    edit.dataset.editType = type.id;
    edit.title = 'Изменить свой блок';
    edit.textContent = '✎';
    edit.addEventListener('click', () => openTypeDialog(type.id));
    row.appendChild(edit);

    wrap.appendChild(row);
  });

  const add = document.createElement('button');
  add.type = 'button';
  add.className = 'pal-add';
  add.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="1.6" fill="none"/></svg><span>Новый блок…</span>';
  add.addEventListener('click', () => openTypeDialog(null));
  wrap.appendChild(add);
}

function customPaletteIcon(type) {
  const shape = SHAPES[type.shape] || SHAPES.process;
  const w = 32, h = 22;
  const stroke = type.stroke || '#3c4a58';
  const fill = type.fill || '#fff';
  return `<svg viewBox="0 0 34 24" aria-hidden="true">
    <g transform="translate(1 1)">
      <path d="${shape.path(w, h)}" fill="${esc(fill)}" stroke="${esc(stroke)}" stroke-width="1.6" />
    </g>
  </svg>`;
}

function paletteActionIcon(kind) {
  const paths = {
    save: '<path d="M4 3h8l4 4v10H4z" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M7 3v5h6V3M8 13h4" fill="none" stroke="currentColor" stroke-width="1.5"/>',
    md: '<path d="M3 5h14v9H3z" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M6 11V8l2 2 2-2v3M13 8v3M13 11l2-2" fill="none" stroke="currentColor" stroke-width="1.3"/>',
    png: '<path d="M3 4h14v12H3z" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="7" cy="8" r="1.5" fill="currentColor"/><path d="M4 14l4-4 3 3 2-2 3 3" fill="none" stroke="currentColor" stroke-width="1.4"/>',
    open: '<path d="M3 6h5l2 2h7v8H3z" fill="none" stroke="currentColor" stroke-width="1.4"/>',
    skill: '<path d="M5 3h10v14H5z" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M8 7h4M8 10h4M8 13h2" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>'
  };
  return `<svg viewBox="0 0 20 20" aria-hidden="true">${paths[kind] || ''}</svg>`;
}

/* ------------------------------------------------------------------ */
/* custom list columns dialog                                         */
/* ------------------------------------------------------------------ */

/**
 * Builds a "Prefix: name" dialog title in the active language. Both parts are translated
 * separately, so the user's own field name is never looked up in the dictionary.
 */
function uiTitle(prefix, name) {
  const separator = currentLang() === 'ru' ? ': ' : ': ';
  const translatedPrefix = typeof t === 'function' ? t(prefix) : prefix;
  const label = typeof t === 'function' ? t(name) : name;
  return translatedPrefix + separator + label;
}

const attrsModal = document.getElementById('attrs-modal');
const attrsState = { defId: null };

function openAttrsDialog(defId) {
  const def = doc.state.fieldDefs.find(f => f.id === defId);
  if (!def) return;
  attrsState.defId = defId;
  document.getElementById('attrs-modal-title').textContent = uiTitle('Свой список', def.name);
  document.getElementById('attr-name').value = '';
  document.getElementById('attr-type').value = 'text';
  renderAttrList();
  attrsModal.hidden = false;
  translateDocument();
  document.getElementById('attr-name').focus();
}

function closeAttrsDialog() {
  attrsModal.hidden = true;
  attrsState.defId = null;
}

function renderAttrList() {
  const def = doc.state.fieldDefs.find(f => f.id === attrsState.defId);
  const list = document.getElementById('attr-list');
  if (!def) {
    list.replaceChildren();
    return;
  }
  const attrs = def.attrs || [];
  if (!attrs.length) {
    const empty = document.createElement('p');
    empty.className = 'attr-empty';
    empty.textContent = 'Колонок пока нет — добавьте хотя бы одну.';
    list.replaceChildren(empty);
    return;
  }

  const head = document.createElement('div');
  head.className = 'attr-head';
  ['Колонка', 'Тип', 'Ред.', 'По умолчанию', ''].forEach(text => {
    const cell = document.createElement('span');
    cell.textContent = text;
    head.appendChild(cell);
  });

  const frag = document.createDocumentFragment();
  frag.appendChild(head);

  attrs.forEach(attr => {
    const row = document.createElement('div');
    row.className = 'attr-row';
    row.dataset.attr = attr.id;

    const name = document.createElement('input');
    name.type = 'text';
    name.value = attr.name;
    name.addEventListener('change', () => {
      const current = doc.state.fieldDefs.find(f => f.id === attrsState.defId);
      const target = current && current.attrs.find(a => a.id === attr.id);
      if (!target) return;
      target.name = name.value.trim() || 'Колонка';
      commitChange();
      saveToLocalStorage();
      renderAll();
    });
    row.appendChild(name);

    const type = document.createElement('select');
    Object.keys(ATTR_TYPES).forEach(key => {
      const opt = document.createElement('option');
      opt.value = key;
      opt.textContent = ATTR_TYPES[key].label;
      if (attrType(attr) === key) opt.selected = true;
      type.appendChild(opt);
    });
    type.addEventListener('change', () => {
      const current = doc.state.fieldDefs.find(f => f.id === attrsState.defId);
      const target = current && current.attrs.find(a => a.id === attr.id);
      if (!target) return;
      target.type = type.value;
      if (type.value !== 'image') target.default = '';
      commitChange();
      saveToLocalStorage();
      renderAll();
      renderAttrList();
    });
    row.appendChild(type);

    const editableLabel = document.createElement('label');
    editableLabel.className = 'attr-editable';
    const editable = document.createElement('input');
    editable.type = 'checkbox';
    editable.checked = attr.editable !== false;
    editable.title = 'Можно менять значение у блока';
    editable.addEventListener('change', () => {
      const current = doc.state.fieldDefs.find(f => f.id === attrsState.defId);
      const target = current && current.attrs.find(a => a.id === attr.id);
      if (!target) return;
      target.editable = editable.checked;
      commitChange();
      saveToLocalStorage();
      renderAll();
    });
    editableLabel.appendChild(editable);
    editableLabel.appendChild(document.createTextNode('ред.'));
    row.appendChild(editableLabel);

    const defWrap = document.createElement('div');
    defWrap.className = 'attr-default' + (attrType(attr) === 'image' ? ' image' : '');
    if (attrType(attr) === 'image') {
      if (attr.default) {
        const img = document.createElement('img');
        img.src = attr.default;
        img.alt = '';
        defWrap.appendChild(img);
      }
      const pick = document.createElement('button');
      pick.type = 'button';
      pick.className = 'btn';
      pick.textContent = attr.default ? 'Сменить' : 'Выбрать';
      pick.addEventListener('click', () => {
        attrImageInput.dataset.attr = attr.id;
        attrImageInput.value = '';
        attrImageInput.click();
      });
      defWrap.appendChild(pick);
    } else {
      const input = document.createElement('input');
      input.type = attrType(attr) === 'number' ? 'number' : 'text';
      input.value = attr.default || '';
      input.placeholder = 'значение';
      input.addEventListener('change', () => {
        const current = doc.state.fieldDefs.find(f => f.id === attrsState.defId);
        const target = current && current.attrs.find(a => a.id === attr.id);
        if (!target) return;
        target.default = input.value;
        commitChange();
        saveToLocalStorage();
        renderAll();
      });
      defWrap.appendChild(input);
    }
    row.appendChild(defWrap);

    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'cf-del';
    del.textContent = '✕';
    del.title = 'Удалить колонку';
    del.addEventListener('click', () => {
      const current = doc.state.fieldDefs.find(f => f.id === attrsState.defId);
      if (!current) return;
      if (!window.confirm(`Удалить колонку «${attr.name}»? Её значения у блоков тоже исчезнут.`)) return;
      removeFieldAttr(current, attr.id);
      commitChange();
      saveToLocalStorage();
      renderAll();
      renderAttrList();
    });
    row.appendChild(del);

    frag.appendChild(row);
  });

  list.replaceChildren(frag);
}

function addAttrFromDialog() {
  const def = doc.state.fieldDefs.find(f => f.id === attrsState.defId);
  if (!def) return;
  const nameInput = document.getElementById('attr-name');
  const name = nameInput.value.trim();
  if (!name) {
    nameInput.focus();
    return;
  }
  addFieldAttr(def, name, document.getElementById('attr-type').value);
  nameInput.value = '';
  commitChange();
  saveToLocalStorage();
  renderAll();
  renderAttrList();
  nameInput.focus();
}

const attrImageInput = document.getElementById('attr-image-input');

/** Small manager for saved row templates, shown from the "Шаблоны…" button. */
function openTemplatesDialog(defId) {
  const def = doc.state.fieldDefs.find(f => f.id === defId);
  if (!def) return;
  optionsState.defId = defId;
  optionsState.image = '';
  optionNameInput.value = '';
  setOptionPreview('');
  document.getElementById('options-modal-title').textContent = uiTitle('Шаблоны', def.name);
  document.getElementById('options-intro').textContent =
    'Сохранённые наборы значений колонок. Такой шаблон добавляется одной кнопкой и подставляет все свои значения.';
  document.getElementById('multi-row').hidden = true;
  document.getElementById('option-add').hidden = true;
  renderTemplateList(def);
  optionsModal.hidden = false;
  translateDocument();
}

function renderTemplateList(def) {
  const list = document.getElementById('option-list');
  const templates = def.options || [];
  if (!templates.length) {
    const empty = document.createElement('p');
    empty.className = 'option-empty';
    empty.textContent = 'Шаблонов пока нет. Заполните строку и нажмите «В шаблоны».';
    list.replaceChildren(empty);
    return;
  }

  const frag = document.createDocumentFragment();
  templates.forEach(template => {
    const row = document.createElement('div');
    row.className = 'option-row';

    const blank = document.createElement('div');
    blank.className = 'option-thumb-empty';
    row.appendChild(blank);

    const input = document.createElement('input');
    input.type = 'text';
    input.value = template.name;
    input.dataset.option = template.id;
    input.addEventListener('change', () => {
      const current = doc.state.fieldDefs.find(f => f.id === optionsState.defId);
      const target = current && current.options.find(o => o.id === template.id);
      if (!target) return;
      target.name = input.value.trim() || 'Шаблон';
      commitChange();
      saveToLocalStorage();
      renderAll();
    });
    row.appendChild(input);

    const summary = document.createElement('span');
    summary.className = 'template-summary';
    summary.dataset.i18nSkip = '';
    summary.textContent = templateTitle(def, template);
    row.appendChild(summary);

    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'cf-del';
    del.textContent = '✕';
    del.title = 'Удалить шаблон';
    del.addEventListener('click', () => {
      const current = doc.state.fieldDefs.find(f => f.id === optionsState.defId);
      if (!current) return;
      if (!window.confirm(`Удалить шаблон «${template.name}»?`)) return;
      removeCustomTemplate(current, template.id);
      commitChange();
      saveToLocalStorage();
      renderAll();
      renderTemplateList(current);
    });
    row.appendChild(del);

    frag.appendChild(row);
  });
  list.replaceChildren(frag);
}

function bindAttrsDialog() {
  document.getElementById('attrs-modal-close').addEventListener('click', closeAttrsDialog);
  document.getElementById('attrs-done').addEventListener('click', closeAttrsDialog);
  document.getElementById('attr-add-btn').addEventListener('click', addAttrFromDialog);
  document.getElementById('attr-name').addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addAttrFromDialog();
    }
  });
  if (attrImageInput) {
    attrImageInput.addEventListener('change', async () => {
      const file = attrImageInput.files && attrImageInput.files[0];
      if (!file) return;
      const dataUrl = await readImageFile(file, 240);
      const def = doc.state.fieldDefs.find(f => f.id === attrsState.defId);
      const target = def && def.attrs.find(a => a.id === attrImageInput.dataset.attr);
      if (!target) return;
      target.default = dataUrl;
      commitChange();
      saveToLocalStorage();
      renderAll();
      renderAttrList();
    });
  }
  attrsModal.addEventListener('click', e => {
    if (e.target === attrsModal) closeAttrsDialog();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !attrsModal.hidden) {
      e.stopPropagation();
      closeAttrsDialog();
    }
  }, true);
}

/* ------------------------------------------------------------------ */
/* custom list editor in the inspector                                */
/* ------------------------------------------------------------------ */

function buildCustomListEditor(block, def) {
  const wrap = document.createElement('div');
  wrap.className = 'cf-value';
  const attrs = def.attrs || [];
  const rows = fieldRawValue(block, def);

  if (!attrs.length) {
    const empty = document.createElement('span');
    empty.className = 'cf-empty';
    empty.textContent = 'Колонок нет — настройте их в «Колонки».';
    wrap.appendChild(empty);
    wrap.appendChild(customAttrsLink(def));
    return wrap;
  }

  const templates = def.options || [];
  if (templates.length) {
    const picker = document.createElement('div');
    picker.className = 'cf-templates';
    const caption = document.createElement('span');
    caption.className = 'cf-templates-caption';
    caption.textContent = 'Шаблоны:';
    picker.appendChild(caption);
    templates.forEach(template => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'chip-option';
      chip.title = templateTitle(def, template);
      chip.appendChild(document.createTextNode(template.name));
      chip.addEventListener('click', () => {
        const target = blockById(block.id);
        if (!target) return;
        const current = fieldRawValue(target, def);
        current.push(customRowFromTemplate(def, template));
        setFieldValue(target, def.id, current);
        commitChange();
        renderAll();
        saveToLocalStorage();
        setStatus(`Добавлен шаблон «${template.name}»`, 1400);
      });
      picker.appendChild(chip);
    });
    wrap.appendChild(picker);
  }

  const list = document.createElement('div');
  list.className = 'custom-rows';

  rows.forEach((row, index) => {
    list.appendChild(customRowEditor(block, def, row, index, attrs));
  });

  if (!rows.length) {
    const empty = document.createElement('span');
    empty.className = 'cf-empty';
    empty.textContent = 'Строк пока нет.';
    list.appendChild(empty);
  }

  wrap.appendChild(list);

  const add = document.createElement('button');
  add.type = 'button';
  add.className = 'recipe-add';
  add.textContent = '+ строка';
  add.addEventListener('click', () => {
    const target = blockById(block.id);
    if (!target) return;
    const current = fieldRawValue(target, def);
    current.push(newCustomRow(def));
    setFieldValue(target, def.id, current);
    commitChange();
    renderAll();
    saveToLocalStorage();
  });
  wrap.appendChild(add);
  wrap.appendChild(customAttrsLink(def));
  wrap.appendChild(customTemplatesLink(def));
  return wrap;
}

function customTemplatesLink(def) {
  const tools = document.createElement('div');
  tools.className = 'cf-tools';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn';
  btn.textContent = 'Шаблоны…';
  btn.title = 'Сохранённые наборы значений для строк';
  btn.addEventListener('click', () => openTemplatesDialog(def.id));
  tools.appendChild(btn);
  const count = document.createElement('span');
  count.className = 'cf-empty';
  count.textContent = `шаблонов: ${(def.options || []).length}`;
  tools.appendChild(count);
  return tools;
}

/** One-line summary of a saved template, used as its tooltip. */
function templateTitle(def, template) {
  const parts = (def.attrs || [])
    .map(attr => {
      const value = template.values ? template.values[attr.id] : '';
      if (!value) return '';
      return `${attr.name}: ${attrType(attr) === 'image' ? 'картинка' : value}`;
    })
    .filter(Boolean);
  return parts.length ? parts.join(', ') : template.name;
}

function customAttrsLink(def) {
  const tools = document.createElement('div');
  tools.className = 'cf-tools';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn';
  btn.textContent = 'Колонки…';
  btn.title = `Настроить колонки поля «${def.name}»`;
  btn.addEventListener('click', () => openAttrsDialog(def.id));
  tools.appendChild(btn);
  const count = document.createElement('span');
  count.className = 'cf-empty';
  count.textContent = `колонок: ${(def.attrs || []).length}`;
  tools.appendChild(count);
  return tools;
}



function customRowEditor(block, def, row, index, attrs) {
  const wrap = document.createElement('div');
  wrap.className = 'custom-row';

  const head = document.createElement('div');
  head.className = 'custom-row-head';
  head.appendChild(document.createTextNode(`Строка ${index + 1}`));

  const tools = document.createElement('span');
  tools.className = 'custom-row-tools';

  const save = document.createElement('button');
  save.type = 'button';
  save.className = 'btn';
  save.textContent = 'В шаблоны';
  save.title = 'Сохранить значения этой строки как шаблон для быстрого добавления';
  save.addEventListener('click', () => {
    const target = blockById(block.id);
    if (!target) return;
    const current = fieldRawValue(target, def);
    const source = current[index];
    if (!source) return;
    const name = (source.values && source.values[attrs[0].id]) || `Шаблон ${(def.options || []).length + 1}`;
    addCustomTemplate(def, name, source.values);
    commitChange();
    renderAll();
    saveToLocalStorage();
    setStatus(`«${name}» сохранён в шаблоны`, 1800);
  });
  tools.appendChild(save);

  const del = document.createElement('button');
  del.type = 'button';
  del.className = 'cf-del';
  del.textContent = '✕';
  del.title = 'Убрать строку';
  del.addEventListener('click', () => {
    const target = blockById(block.id);
    if (!target) return;
    const current = fieldRawValue(target, def).filter((_, i) => i !== index);
    setFieldValue(target, def.id, current);
    commitChange();
    renderAll();
    saveToLocalStorage();
  });
  tools.appendChild(del);

  head.appendChild(tools);
  wrap.appendChild(head);

  const values = document.createElement('div');
  values.className = 'custom-row-values';

  attrs.forEach(attr => {
    values.appendChild(customAttrField(block, def, row, index, attr));
  });

  wrap.appendChild(values);
  return wrap;
}

function customAttrField(block, def, row, index, attr) {
  const field = document.createElement('div');
  field.className = 'custom-row-field';

  const label = document.createElement('span');
  label.textContent = attr.name;
  label.title = attr.name + (attr.editable === false ? ' (только чтение)' : '');
  field.appendChild(label);

  const editable = attr.editable !== false;
  const type = attrType(attr);

  const write = value => {
    const target = blockById(block.id);
    if (!target) return;
    const current = fieldRawValue(target, def);
    if (!current[index]) return;
    current[index].values = { ...(current[index].values || {}), [attr.id]: value };
    setFieldValue(target, def.id, current);
    refreshNodeText(target);
  };

  if (type === 'image') {
    const box = document.createElement('div');
    box.className = 'row-image';
    const current = attrValue(row, attr);
    if (current) {
      const img = document.createElement('img');
      img.src = current;
      img.alt = '';
      box.appendChild(img);
    }
    const pick = document.createElement('button');
    pick.type = 'button';
    pick.className = 'btn';
    pick.textContent = current ? 'Сменить' : 'Выбрать';
    pick.disabled = !editable;
    const file = document.createElement('input');
    file.type = 'file';
    file.accept = 'image/*';
    file.hidden = true;
    pick.addEventListener('click', () => file.click());
    file.addEventListener('change', async () => {
      const picked = file.files && file.files[0];
      if (!picked) return;
      const dataUrl = await readImageFile(picked, 320);
      write(dataUrl);
      commitChange();
      renderAll();
      saveToLocalStorage();
    });
    box.appendChild(pick);
    box.appendChild(file);
    if (current && editable) {
      const clear = document.createElement('button');
      clear.type = 'button';
      clear.className = 'cf-del';
      clear.textContent = '✕';
      clear.title = 'Убрать картинку';
      clear.addEventListener('click', () => {
        write('');
        commitChange();
        renderAll();
        saveToLocalStorage();
      });
      box.appendChild(clear);
    }
    field.appendChild(box);
    return field;
  }

  const input = document.createElement('input');
  input.type = type === 'number' ? 'number' : 'text';
  input.value = attrValue(row, attr);
  input.readOnly = !editable;
  input.placeholder = attr.default ? String(attr.default) : '';
  if (!editable) input.classList.add('readonly');
  input.title = !editable ? 'Колонка только для чтения' : '';
  input.addEventListener('input', () => write(input.value));
  input.addEventListener('change', () => {
    commitChange();
    renderAll();
    saveToLocalStorage();
  });
  field.appendChild(input);
  return field;
}

/* ------------------------------------------------------------------ */
/* custom block types                                                 */
/* ------------------------------------------------------------------ */

const typeModal = document.getElementById('type-modal');
const typeNameInput = document.getElementById('type-name');
const typeShapesEl = document.getElementById('type-shapes');
const typeFill = document.getElementById('type-fill');
const typeFillHex = document.getElementById('type-fill-hex');
const typeStroke = document.getElementById('type-stroke');
const typeStrokeHex = document.getElementById('type-stroke-hex');
const typeW = document.getElementById('type-w');
const typeH = document.getElementById('type-h');
const typePreview = document.getElementById('type-preview');
const typeError = document.getElementById('type-error');
const TYPE_SHAPES = ['process', 'decision', 'terminator', 'subroutine', 'data', 'display', 'loop', 'connector', 'comment'];
const typeDraft = { id: null, shape: 'process' };

function openTypeDialog(typeId) {
  typeDraft.id = typeId || null;
  const custom = typeId ? customTypeById(typeId) : null;
  typeNameInput.value = custom ? custom.name : '';
  typeDraft.shape = custom ? custom.shape : 'process';
  typeFill.value = custom ? custom.fill : '#ffffff';
  typeFillHex.value = typeFill.value;
  typeStroke.value = custom && custom.stroke ? custom.stroke : '#2f3b47';
  typeStrokeHex.value = typeStroke.value;
  typeW.value = custom ? custom.w : 168;
  typeH.value = custom ? custom.h : 72;
  typeError.textContent = '';
  document.getElementById('type-modal-title').textContent = custom ? 'Изменить свой блок' : 'Новый свой блок';
  document.getElementById('type-save').textContent = custom ? 'Сохранить' : 'Создать';
  document.getElementById('btn-del-type').hidden = !custom;
  buildShapePicker();
  renderTypePreview();
  typeModal.hidden = false;
  translateDocument();
  typeNameInput.focus();
  typeNameInput.select();
}

function closeTypeDialog() {
  typeModal.hidden = true;
  typeDraft.id = null;
}

function buildShapePicker() {
  const frag = document.createDocumentFragment();
  TYPE_SHAPES.forEach(key => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'shape-option' + (typeDraft.shape === key ? ' active' : '');
    btn.dataset.shape = key;
    btn.title = SHAPES[key].label;
    const w = 32, h = 22;
    btn.innerHTML = `<svg viewBox="0 0 34 24" aria-hidden="true"><g transform="translate(1 1)"><path d="${SHAPES[key].path(w, h)}" fill="#fff" stroke="#3c4a58" stroke-width="1.4"/></g></svg>`;
    btn.addEventListener('click', () => {
      typeDraft.shape = key;
      buildShapePicker();
      renderTypePreview();
    });
    frag.appendChild(btn);
  });
  typeShapesEl.replaceChildren(frag);
}

function renderTypePreview() {
  const w = Math.max(MIN_W, parseFloat(typeW.value) || 168);
  const h = Math.max(MIN_H, parseFloat(typeH.value) || 72);
  const shape = SHAPES[typeDraft.shape] || SHAPES.process;
  const fill = typeFill.value || '#ffffff';
  const stroke = typeStroke.value || '#2f3b47';
  const maxW = 250, maxH = 110;
  const scale = Math.min(1, maxW / w, maxH / h);
  const pw = Math.round(w * scale), ph = Math.round(h * scale);
  typePreview.innerHTML = typeDraft.shape === 'comment'
    ? `<div style="font:italic 13px/1.3 'Segoe UI',sans-serif;color:${esc(stroke)};text-align:center;max-width:${maxW}px">Текст / комментарий</div>`
    : `<svg width="${pw}" height="${ph}" viewBox="0 0 ${w} ${h}" aria-hidden="true">
        <path d="${shape.path(w, h)}" fill="${esc(fill)}" stroke="${esc(stroke)}" stroke-width="1.8" />
      </svg>`;
}

function setTypeColor(which, value) {
  if (which === 'fill') {
    typeFill.value = value;
    typeFillHex.value = value;
  } else {
    typeStroke.value = value;
    typeStrokeHex.value = value;
  }
  renderTypePreview();
}

function saveTypeDialog() {
  const name = typeNameInput.value.trim();
  if (!name) {
    typeError.textContent = 'Введите название блока.';
    typeNameInput.focus();
    return;
  }
  const w = Math.max(MIN_W, parseFloat(typeW.value) || 168);
  const h = Math.max(MIN_H, parseFloat(typeH.value) || 72);
  const payload = {
    name,
    shape: typeDraft.shape,
    fill: typeFill.value || '#ffffff',
    stroke: typeStroke.value || '#2f3b47',
    w,
    h
  };

  if (typeDraft.id) {
    const custom = customTypeById(typeDraft.id);
    if (!custom) return;
    const oldFill = custom.fill;
    const oldSize = { w: custom.w, h: custom.h };
    Object.assign(custom, payload);
    // blocks that still had the type's default fill/size follow the edit;
    // blocks the user recoloured or resized keep their own values
    doc.state.blocks.forEach(b => {
      if (b.type !== custom.id) return;
      if (b.fill === oldFill) b.fill = payload.fill;
      if (b.w === oldSize.w && b.h === oldSize.h) {
        b.w = payload.w;
        b.h = payload.h;
      }
    });
    setStatus('Свой блок обновлён', 1500);
  } else {
    const id = uid('ct');
    doc.state.blockTypes.push({ id, ...payload });
    setStatus(`Свой блок «${name}» добавлен`, 1800);
  }

  commitChange();
  closeTypeDialog();
  buildPalette();
  renderAll();
  saveToLocalStorage();
}

function deleteTypeDialog() {
  if (!typeDraft.id) return;
  const custom = customTypeById(typeDraft.id);
  if (!custom) return;
  const used = doc.state.blocks.filter(b => b.type === typeDraft.id).length;
  const question = used
    ? `Удалить свой блок «${custom.name}»? На схеме ${used} шт. — они станут обычными блоками.\nУдалятся и его дополнительные поля.`
    : `Удалить свой блок «${custom.name}» и его дополнительные поля?`;
  if (!window.confirm(question)) return;
  doc.state.blockTypes = doc.state.blockTypes.filter(t => t.id !== custom.id);
  doc.state.fieldDefs = doc.state.fieldDefs.filter(f => f.type !== custom.id);
  doc.state.blocks.forEach(b => {
    if (b.type === custom.id) {
      b.type = 'process';
      b.stroke = '';
    }
  });
  commitChange();
  closeTypeDialog();
  buildPalette();
  renderAll();
  saveToLocalStorage();
  setStatus('Свой блок удалён', 1500);
}

function bindTypeDialog() {
  document.getElementById('type-modal-close').addEventListener('click', closeTypeDialog);
  document.getElementById('type-cancel').addEventListener('click', closeTypeDialog);
  document.getElementById('type-save').addEventListener('click', saveTypeDialog);
  document.getElementById('btn-del-type').addEventListener('click', deleteTypeDialog);
  typeFill.addEventListener('input', () => setTypeColor('fill', typeFill.value));
  typeStroke.addEventListener('input', () => setTypeColor('stroke', typeStroke.value));
  typeFillHex.addEventListener('change', () => {
    const v = normalizeHex(typeFillHex.value);
    if (v) setTypeColor('fill', v);
    else typeFillHex.value = typeFill.value;
  });
  typeStrokeHex.addEventListener('change', () => {
    const v = normalizeHex(typeStrokeHex.value);
    if (v) setTypeColor('stroke', v);
    else typeStrokeHex.value = typeStroke.value;
  });
  typeW.addEventListener('input', renderTypePreview);
  typeH.addEventListener('input', renderTypePreview);
  typeModal.addEventListener('click', e => {
    if (e.target === typeModal) closeTypeDialog();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !typeModal.hidden) {
      e.stopPropagation();
      closeTypeDialog();
    }
  }, true);
}

/* ------------------------------------------------------------------ */
/* options dialog for list fields                                     */
/* ------------------------------------------------------------------ */

const optionsModal = document.getElementById('options-modal');
const optionNameInput = document.getElementById('option-name');
const optionImageInput = document.getElementById('option-image-input');
const optionPreview = document.getElementById('option-preview');
const optionPreviewImg = document.getElementById('option-preview-img');
const optionsState = { defId: null, image: '' };

/** Reads an image file into a data URL, downscaled so JSON stays reasonable. */
function readImageFile(file, maxSize) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Не удалось прочитать файл'));
    reader.onload = () => {
      const src = String(reader.result || '');
      const img = new Image();
      img.onerror = () => resolve(src);
      img.onload = () => {
        const limit = maxSize || 640;
        const scale = Math.min(1, limit / Math.max(img.width, img.height));
        if (scale >= 1 && src.length < 90000) {
          resolve(src);
          return;
        }
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const type = /\.png$/i.test(file.name) ? 'image/png' : 'image/jpeg';
        resolve(canvas.toDataURL(type, type === 'image/jpeg' ? 0.82 : undefined));
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

function openOptionsDialog(defId) {
  const def = doc.state.fieldDefs.find(f => f.id === defId);
  if (!def) return;
  optionsState.defId = defId;
  optionsState.image = '';
  optionNameInput.value = '';
  setOptionPreview('');
  document.getElementById('options-modal-title').textContent = uiTitle('Варианты', def.name);
  document.getElementById('options-intro').textContent = 'Пункты, из которых пользователь выбирает значения. Картинка нужна для полей «Список с картинками».';
  const multi = document.getElementById('option-multi');
  multi.checked = def.multi !== false;
  document.getElementById('multi-row').hidden = !FIELD_KINDS[fieldKind(def)].options;
  document.getElementById('option-add').hidden = false;
  renderOptionList();
  optionsModal.hidden = false;
  translateDocument();
  optionNameInput.focus();
}

/** "Show on block" switch placed next to the field name in the inspector. */
function fieldVisibilityToggle(block, def) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'cf-eye';
  const apply = () => {
    const visible = fieldVisible(block.type, def.id);
    btn.classList.toggle('off', !visible);
    btn.textContent = visible ? '👁' : '🚫';
    btn.title = visible ? 'Скрыть на блоке (для всего типа)' : 'Показать на блоке (для всего типа)';
    btn.setAttribute('aria-pressed', String(!visible));
  };
  apply();
  btn.addEventListener('click', () => {
    setFieldVisible(block.type, def.id, !fieldVisible(block.type, def.id));
    commitChange();
    renderAll();
    saveToLocalStorage();
  });
  return btn;
}

function closeOptionsDialog() {
  optionsModal.hidden = true;
  optionsState.defId = null;
  optionsState.image = '';
}

function setOptionPreview(src) {
  optionsState.image = src || '';
  optionPreview.hidden = !src;
  if (src) optionPreviewImg.src = src;
}

function renderOptionList() {
  const def = doc.state.fieldDefs.find(f => f.id === optionsState.defId);
  const list = document.getElementById('option-list');
  if (!def) {
    list.replaceChildren();
    return;
  }
  if (!def.options || !def.options.length) {
    const empty = document.createElement('p');
    empty.className = 'option-empty';
    empty.textContent = 'Пока нет вариантов.';
    list.replaceChildren(empty);
    return;
  }

  const frag = document.createDocumentFragment();
  def.options.forEach(option => {
    const row = document.createElement('div');
    row.className = 'option-row';

    if (option.image) {
      const img = document.createElement('img');
      img.src = option.image;
      img.alt = '';
      row.appendChild(img);
    } else {
      const blank = document.createElement('div');
      blank.className = 'option-thumb-empty';
      row.appendChild(blank);
    }

    const input = document.createElement('input');
    input.type = 'text';
    input.value = option.name;
    input.dataset.option = option.id;
    input.addEventListener('change', () => {
      const current = doc.state.fieldDefs.find(f => f.id === optionsState.defId);
      const target = current && current.options.find(o => o.id === option.id);
      if (!target) return;
      target.name = input.value.trim() || 'Пункт';
      commitChange();
      saveToLocalStorage();
      renderAll();
    });
    row.appendChild(input);

    const pic = document.createElement('button');
    pic.type = 'button';
    pic.className = 'btn';
    pic.textContent = 'Фото';
    pic.addEventListener('click', () => {
      optionImageInput.dataset.target = option.id;
      optionImageInput.value = '';
      optionImageInput.click();
    });
    row.appendChild(pic);

    if (option.image) {
      const drop = document.createElement('button');
      drop.type = 'button';
      drop.className = 'btn ghost';
      drop.textContent = 'Убрать';
      drop.addEventListener('click', () => {
        const current = doc.state.fieldDefs.find(f => f.id === optionsState.defId);
        const target = current && current.options.find(o => o.id === option.id);
        if (!target) return;
        target.image = '';
        commitChange();
        saveToLocalStorage();
        renderAll();
        renderOptionList();
      });
      row.appendChild(drop);
    }

    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'cf-del';
    del.textContent = '✕';
    del.title = 'Удалить вариант';
    del.addEventListener('click', () => {
      const current = doc.state.fieldDefs.find(f => f.id === optionsState.defId);
      if (!current) return;
      if (!window.confirm(`Удалить вариант «${option.name}»? У блоков он тоже снимется.`)) return;
      removeFieldOption(current, option.id);
      commitChange();
      saveToLocalStorage();
      renderAll();
      renderOptionList();
    });
    row.appendChild(del);

    frag.appendChild(row);
  });
  list.replaceChildren(frag);
}

function addOptionFromDialog() {
  const def = doc.state.fieldDefs.find(f => f.id === optionsState.defId);
  if (!def) return;
  const name = optionNameInput.value.trim();
  if (!name) {
    optionNameInput.focus();
    return;
  }
  addFieldOption(def, name, optionsState.image);
  optionNameInput.value = '';
  setOptionPreview('');
  commitChange();
  saveToLocalStorage();
  renderAll();
  renderOptionList();
  optionNameInput.focus();
}

function bindOptionsDialog() {
  document.getElementById('options-modal-close').addEventListener('click', closeOptionsDialog);
  document.getElementById('options-done').addEventListener('click', closeOptionsDialog);
  document.getElementById('option-add-btn').addEventListener('click', addOptionFromDialog);
  optionNameInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addOptionFromDialog();
    }
  });
  document.getElementById('option-image-btn').addEventListener('click', () => {
    optionImageInput.dataset.target = 'new';
    optionImageInput.value = '';
    optionImageInput.click();
  });
  optionImageInput.addEventListener('change', async () => {
    const file = optionImageInput.files && optionImageInput.files[0];
    if (!file) return;
    const dataUrl = await readImageFile(file, 240);
    const targetId = optionImageInput.dataset.target;
    if (targetId && targetId !== 'new') {
      const def = doc.state.fieldDefs.find(f => f.id === optionsState.defId);
      const target = def && def.options.find(o => o.id === targetId);
      if (target) {
        target.image = dataUrl;
        commitChange();
        saveToLocalStorage();
        renderAll();
        renderOptionList();
      }
    } else {
      setOptionPreview(dataUrl);
    }
  });
  document.getElementById('option-preview-clear').addEventListener('click', () => setOptionPreview(''));
  document.getElementById('option-multi').addEventListener('change', e => {
    const current = doc.state.fieldDefs.find(f => f.id === optionsState.defId);
    if (!current) return;
    current.multi = e.target.checked;
    if (!current.multi) {
      doc.state.blocks.forEach(b => {
        if (b.type !== current.type) return;
        const value = fieldRawValue(b, current);
        if (value.length > 1) setFieldValue(b, current.id, value.slice(0, 1));
      });
    }
    commitChange();
    saveToLocalStorage();
    renderAll();
  });
  optionsModal.addEventListener('click', e => {
    if (e.target === optionsModal) closeOptionsDialog();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !optionsModal.hidden) {
      e.stopPropagation();
      closeOptionsDialog();
    }
  }, true);
}

function normalizeHex(value) {
  let v = String(value || '').trim();
  if (!v) return '';
  if (!v.startsWith('#')) v = '#' + v;
  if (!/^#[0-9a-fA-F]{6}$/.test(v)) return '';
  return v.toLowerCase();
}

/* ------------------------------------------------------------------ */
/* skills for agents                                                  */
/* ------------------------------------------------------------------ */

const skillsModal = document.getElementById('skills-modal');
const skillsListEl = document.getElementById('skills-list');

function openSkillsDialog() {
  renderSkillsList();
  skillsModal.hidden = false;
  translateDocument();
}

function closeSkillsDialog() {
  skillsModal.hidden = true;
}

function renderSkillsList() {
  const frag = document.createDocumentFragment();
  DIAGRAM_SKILLS.forEach(skill => {
    const row = document.createElement('div');
    row.className = 'skill-row';

    const info = document.createElement('div');
    info.className = 'skill-info';
    const title = document.createElement('div');
    title.className = 'skill-title';
    title.textContent = skill.title;
    const meta = document.createElement('div');
    meta.className = 'skill-meta';
    meta.textContent = skill.install;
    info.appendChild(title);
    info.appendChild(meta);

    const actions = document.createElement('div');
    actions.className = 'skill-actions';

    const copy = document.createElement('button');
    copy.type = 'button';
    copy.className = 'btn';
    copy.textContent = 'Копировать';
    copy.addEventListener('click', () => copySkill(skill));

    const save = document.createElement('button');
    save.type = 'button';
    save.className = 'btn primary';
    save.textContent = 'Скачать';
    save.addEventListener('click', () => downloadSkill(skill));

    actions.appendChild(copy);
    actions.appendChild(save);
    row.appendChild(info);
    row.appendChild(actions);
    frag.appendChild(row);
  });

  const bundle = document.createElement('div');
  bundle.className = 'skill-bundle';
  const bundleText = document.createElement('p');
  bundleText.className = 'skill-meta';
  bundleText.textContent = 'Все три файла одним архивом: две папки скиллов и справочник.';
  const bundleBtn = document.createElement('button');
  bundleBtn.type = 'button';
  bundleBtn.className = 'btn wide';
  bundleBtn.textContent = 'Скачать всё (ZIP)';
  bundleBtn.addEventListener('click', downloadSkillsZip);
  bundle.appendChild(bundleText);
  bundle.appendChild(bundleBtn);

  const hint = document.createElement('p');
  hint.className = 'skill-hint';
  hint.innerHTML = 'Скиллы: <code>.opencode/skills/&lt;имя&gt;/SKILL.md</code>; справочник — куда удобно. '
    + 'Агент, у которого есть скилл <code>diagram-reader</code>, сам попросит файл схемы и разберёт его.';

  frag.appendChild(bundle);
  frag.appendChild(hint);
  skillsListEl.replaceChildren(frag);
}

async function copySkill(skill) {
  try {
    await navigator.clipboard.writeText(skill.body);
    setStatus(`«${skill.title}» скопирован`, 1800);
  } catch (err) {
    const area = document.createElement('textarea');
    area.value = skill.body;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand && document.execCommand('copy');
    area.remove();
    setStatus(ok ? `«${skill.title}» скопирован` : 'Не удалось скопировать — используйте «Скачать»',
      ok ? 1800 : 3000);
  }
}

function downloadSkill(skill) {
  downloadBlob(new Blob([skill.body], { type: 'text/markdown;charset=utf-8' }),
    skill.id + '-' + skill.filename);
  setStatus(`«${skill.title}» сохранён`, 1800);
}

/** Minimal stored-ZIP writer: no compression, UTF-8 names, no external library. */
function downloadSkillsZip() {
  const files = DIAGRAM_SKILLS.map(skill => ({
    name: `${skill.id}/${skill.filename}`,
    text: skill.body
  }));
  files.push({
    name: 'README.md',
    text: [
      '# DiagramForge — skills for agents',
      '',
      'Две OpenCode-скилла и справочник по формату:',
      '',
      '```',
      '.opencode/skills/diagram-format/SKILL.md',
      '.opencode/skills/diagram-reader/SKILL.md',
      'diagram-schema/diagram-schema.md    — справочник для человека',
      '```',
      '',
      '`diagram-schema.md` — не скилл: положите его рядом со схемами или в docs.',
      ''
    ].join('\n')
  });
  const blob = buildZip(files);
  downloadBlob(blob, 'diagram-editor-skills.zip');
  setStatus('Архив со скиллами сохранён', 2000);
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

function buildZip(files) {
  const encoder = new TextEncoder();
  const chunks = [];
  const central = [];
  let offset = 0;

  const now = new Date();
  const dosTime = ((now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)) & 0xFFFF;
  const dosDate = (((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()) & 0xFFFF;

  files.forEach(file => {
    const nameBytes = encoder.encode(file.name);
    const dataBytes = encoder.encode(file.text);
    const crc = crc32(dataBytes);

    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true);       // UTF-8 names
    local.setUint16(8, 0, true);            // stored, no compression
    local.setUint16(10, dosTime, true);
    local.setUint16(12, dosDate, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, dataBytes.length, true);
    local.setUint32(22, dataBytes.length, true);
    local.setUint16(26, nameBytes.length, true);
    local.setUint16(28, 0, true);

    chunks.push(new Uint8Array(local.buffer), nameBytes, dataBytes);

    const dir = new DataView(new ArrayBuffer(46));
    dir.setUint32(0, 0x02014b50, true);
    dir.setUint16(4, 20, true);
    dir.setUint16(6, 20, true);
    dir.setUint16(8, 0x0800, true);
    dir.setUint16(10, 0, true);
    dir.setUint16(12, dosTime, true);
    dir.setUint16(14, dosDate, true);
    dir.setUint32(16, crc, true);
    dir.setUint32(20, dataBytes.length, true);
    dir.setUint32(24, dataBytes.length, true);
    dir.setUint16(28, nameBytes.length, true);
    dir.setUint16(30, 0, true);
    dir.setUint16(32, 0, true);
    dir.setUint16(34, 0, true);
    dir.setUint16(36, 0, true);
    dir.setUint32(38, 0, true);
    dir.setUint32(42, offset, true);
    central.push(new Uint8Array(dir.buffer), nameBytes);

    offset += 30 + nameBytes.length + dataBytes.length;
  });

  const centralSize = central.reduce((sum, part) => sum + part.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(4, 0, true);
  end.setUint16(6, 0, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, offset, true);
  end.setUint16(20, 0, true);

  return new Blob([...chunks, ...central, new Uint8Array(end.buffer)], { type: 'application/zip' });
}

function bindSkillsDialog() {
  document.getElementById('skills-modal-close').addEventListener('click', closeSkillsDialog);
  document.getElementById('skills-close').addEventListener('click', closeSkillsDialog);
  skillsModal.addEventListener('click', e => {
    if (e.target === skillsModal) closeSkillsDialog();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !skillsModal.hidden) {
      e.stopPropagation();
      closeSkillsDialog();
    }
  }, true);
}

const swatches = [['#ffffff', 'Белый'], ['#e7f8ef', 'Зелёный'], ['#e3f0ff', 'Синий'],
  ['#fff4e5', 'Оранжевый'], ['#fde8e8', 'Красный'], ['#f2eafd', 'Фиолетовый']];

const strokeSwatches = [['', 'Как у типа'], ['#2f3b47', 'Тёмный'], ['#17b26a', 'Зелёный'],
  ['#2e90fa', 'Синий'], ['#f79009', 'Оранжевый'], ['#d92d20', 'Красный'], ['#7a5af8', 'Фиолетовый']];

function buildSwatches() {
  const frag = document.createDocumentFragment();
  swatches.forEach(([value, label]) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'swatch';
    btn.dataset.fill = value;
    btn.style.background = value;
    btn.title = label;
    btn.addEventListener('click', () => {
      const blocks = selectedBlocks();
      if (!blocks.length) return;
      blocks.forEach(b => { b.fill = value; });
      commitChange();
      renderAll();
      saveToLocalStorage();
    });
    frag.appendChild(btn);
  });
  swatchesEl.replaceChildren(frag);

  const strokeFrag = document.createDocumentFragment();
  strokeSwatches.forEach(([value, label]) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'swatch' + (value === '' ? ' swatch-auto' : '');
    btn.dataset.stroke = value;
    if (value) {
      btn.style.background = value;
    } else {
      btn.textContent = 'A';
      btn.style.background = 'repeating-linear-gradient(45deg,#fff,#fff 3px,#dfe6ee 3px,#dfe6ee 6px)';
    }
    btn.title = label;
    btn.addEventListener('click', () => {
      const blocks = selectedBlocks();
      if (!blocks.length) return;
      blocks.forEach(b => { b.stroke = value; });
      commitChange();
      renderAll();
      saveToLocalStorage();
    });
    strokeFrag.appendChild(btn);
  });
  document.getElementById('stroke-swatches').replaceChildren(strokeFrag);
}

function syncInspector() {
  const blocks = selectedBlocks();
  const edge = doc.selection.edgeId ? edgeById(doc.selection.edgeId) : null;

  inspEmpty.hidden = blocks.length > 0 || !!edge;
  inspBlock.hidden = blocks.length === 0;
  inspEdge.hidden = !edge;

  const single = blocks.length === 1;
  inspTitle.disabled = !single;
  inspDesc.disabled = !single;

  if (single) {
    const b = blocks[0];
    const def = typeDefinition(b.type);
    inspType.textContent = def.custom ? def.custom.name : (TYPE_TITLES[b.type] || b.type);
    inspId.textContent = b.id;
    if (document.activeElement !== inspTitle) inspTitle.value = b.title;
    if (document.activeElement !== inspDesc) inspDesc.value = b.description;
    setGeomField(inspX, b.x);
    setGeomField(inspY, b.y);
    setGeomField(inspW, b.w);
    setGeomField(inspH, b.h);
    setGeomField(inspAngle, b.angle || 0);
    swatchesEl.querySelectorAll('.swatch').forEach(s => {
      s.classList.toggle('active', s.dataset.fill === b.fill);
    });
    document.querySelectorAll('#stroke-swatches .swatch').forEach(s => {
      s.classList.toggle('active', (s.dataset.stroke || '') === (b.stroke || ''));
    });
    const custom = document.getElementById('insp-stroke-custom');
    custom.value = normalizeHex(b.stroke) || normalizeHex(blockStroke(b)) || '#2f3b47';
    buildInspectorFields(b);
  } else if (blocks.length > 1) {
    inspType.textContent = `Выбрано блоков: ${blocks.length}`;
    inspId.textContent = '';
    inspTitle.value = '';
    inspDesc.value = '';
    [inspX, inspY, inspW, inspH, inspAngle].forEach(el => { el.value = ''; });
    swatchesEl.querySelectorAll('.swatch').forEach(s => s.classList.remove('active'));
    document.querySelectorAll('#stroke-swatches .swatch').forEach(s => s.classList.remove('active'));
    document.getElementById('insp-fields').replaceChildren();
    setFieldHint(blocks);
  }

  if (edge) {
    edgeDir.value = edge.direction;
    if (document.activeElement !== edgeLabel) edgeLabel.value = edge.label;
    const from = blockById(edge.from);
    const to = blockById(edge.to);
    const arrows = { forward: '→', backward: '←', both: '↔', none: '—' };
    edgeNote.textContent = `${from ? blockName(from) : '?'} ${arrows[edge.direction] || '→'} ${to ? blockName(to) : '?'}`;
  }
}

function setGeomField(el, value) {
  if (document.activeElement === el) return;
  el.value = Math.round(value * 10) / 10;
}

/**
 * Renders one input per extra field defined for the selected block's type.
 * Field definitions belong to the type, values belong to the block.
 */
function buildInspectorFields(block) {
  const wrap = document.getElementById('insp-fields');
  const defs = fieldDefsForType(block.type);
  const frag = document.createDocumentFragment();

  if (!defs.length) {
    const empty = document.createElement('p');
    empty.className = 'cf-empty';
    empty.textContent = 'Полей пока нет — добавьте ниже.';
    frag.appendChild(empty);
  }

  defs.forEach(def => {
    const row = document.createElement('div');
    row.className = 'custom-field';
    row.dataset.def = def.id;

    const head = document.createElement('div');
    head.className = 'cf-head';

    const name = document.createElement('span');
    name.className = 'cf-name';
    // Field names are user data, not UI copy.
    name.dataset.i18nSkip = '';
    name.textContent = def.name;
    name.title = def.name;
    head.appendChild(name);

    const tag = document.createElement('span');
    tag.className = 'cf-tag';
    tag.textContent = FIELD_KINDS[fieldKind(def)].label;
    head.appendChild(tag);

    head.appendChild(fieldVisibilityToggle(block, def));

    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'cf-del';
    del.textContent = '✕';
    del.title = `Убрать поле «${def.name}» у всех блоков этого типа`;
    del.addEventListener('click', () => {
      if (!window.confirm(`Убрать поле «${def.name}» у всех блоков этого типа? Значения будут потеряны.`)) return;
      removeFieldDef(def.id);
      commitChange();
      renderAll();
      saveToLocalStorage();
      setStatus(`Поле «${def.name}» удалено`, 1800);
    });
    head.appendChild(del);

    row.appendChild(head);
    row.appendChild(buildFieldEditor(block, def));
    frag.appendChild(row);
  });

  wrap.replaceChildren(frag);
  setFieldHint([block]);
  buildVisibilityList(block);
}

/** Editor for one field value, chosen by the field kind. */
function buildFieldEditor(block, def) {
  const kind = fieldKind(def);
  if (kind === 'image') return buildImageEditor(block, def);
  if (kind === 'list') return buildListEditor(block, def);
  if (kind === 'list-image') return buildImageListEditor(block, def);
  if (kind === 'list-image-qty') return buildRecipeEditor(block, def);
  if (kind === 'list-custom') return buildCustomListEditor(block, def);
  return buildTextEditor(block, def);
}

function commitFieldEdit(block) {
  const target = blockById(block.id);
  if (!target) return;
  refreshNodeText(target);
}

function buildTextEditor(block, def) {
  const input = document.createElement('input');
  input.type = 'text';
  input.value = fieldRawValue(block, def);
  input.placeholder = def.name;
  input.dataset.def = def.id;
  input.addEventListener('input', () => {
    const target = blockById(block.id);
    if (!target) return;
    setFieldValue(target, def.id, input.value);
    commitFieldEdit(target);
  });
  input.addEventListener('change', () => {
    commitChange();
    saveToLocalStorage();
    renderAll();
  });
  return input;
}

function buildImageEditor(block, def) {
  const wrap = document.createElement('div');
  wrap.className = 'cf-value';

  const current = fieldRawValue(block, def);
  const preview = document.createElement('div');
  preview.className = 'cf-image';

  if (current) {
    const img = document.createElement('img');
    img.src = current;
    img.alt = def.name;
    preview.appendChild(img);
  }

  const pick = document.createElement('button');
  pick.type = 'button';
  pick.className = 'btn';
  pick.textContent = current ? 'Заменить' : 'Выбрать картинку';

  const clear = document.createElement('button');
  clear.type = 'button';
  clear.className = 'btn ghost';
  clear.textContent = 'Убрать';
  clear.hidden = !current;

  const file = document.createElement('input');
  file.type = 'file';
  file.accept = 'image/*';
  file.hidden = true;

  pick.addEventListener('click', () => file.click());
  file.addEventListener('change', async () => {
    const picked = file.files && file.files[0];
    if (!picked) return;
    const dataUrl = await readImageFile(picked, 640);
    const target = blockById(block.id);
    if (!target) return;
    setFieldValue(target, def.id, dataUrl);
    commitChange();
    renderAll();
    saveToLocalStorage();
    setStatus('Картинка добавлена', 1500);
  });

  clear.addEventListener('click', () => {
    const target = blockById(block.id);
    if (!target) return;
    setFieldValue(target, def.id, '');
    commitChange();
    renderAll();
    saveToLocalStorage();
  });

  preview.appendChild(pick);
  preview.appendChild(clear);
  preview.appendChild(file);
  wrap.appendChild(preview);
  return wrap;
}

function buildListEditor(block, def) {
  const wrap = document.createElement('div');
  wrap.className = 'cf-value';
  wrap.appendChild(listPicker(block, def, 'chip-picker'));
  wrap.appendChild(optionsLink(def));
  return wrap;
}

function buildImageListEditor(block, def) {
  const wrap = document.createElement('div');
  wrap.className = 'cf-value';
  wrap.appendChild(listPicker(block, def, 'chip-picker'));
  wrap.appendChild(optionsLink(def));
  return wrap;
}

function listPicker(block, def, cls) {
  const picker = document.createElement('div');
  picker.className = cls;
  if (!def.options || !def.options.length) {
    const empty = document.createElement('span');
    empty.className = 'cf-empty';
    empty.textContent = 'Нет вариантов — добавьте их в «Варианты».';
    picker.appendChild(empty);
    return picker;
  }
  const value = fieldRawValue(block, def);
  def.options.forEach(option => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip-option' + (value.includes(option.id) ? ' active' : '');
    btn.dataset.option = option.id;
    if (option.image) {
      const img = document.createElement('img');
      img.src = option.image;
      img.alt = '';
      btn.appendChild(img);
    }
    btn.appendChild(document.createTextNode(option.name));
    btn.addEventListener('click', () => {
      const target = blockById(block.id);
      if (!target) return;
      const current = fieldRawValue(target, def);
      let next;
      if (def.multi !== false) {
        next = current.includes(option.id)
          ? current.filter(id => id !== option.id)
          : [...current, option.id];
      } else {
        next = current.includes(option.id) ? [] : [option.id];
      }
      setFieldValue(target, def.id, next);
      commitChange();
      renderAll();
      saveToLocalStorage();
    });
    picker.appendChild(btn);
  });
  return picker;
}

function buildRecipeEditor(block, def) {
  const wrap = document.createElement('div');
  wrap.className = 'cf-value';
  const rows = fieldRawValue(block, def);

  if (!def.options || !def.options.length) {
    const empty = document.createElement('span');
    empty.className = 'cf-empty';
    empty.textContent = 'Нет вариантов — добавьте их в «Варианты».';
    wrap.appendChild(empty);
    wrap.appendChild(optionsLink(def));
    return wrap;
  }

  rows.forEach((row, index) => {
    wrap.appendChild(recipeLine(block, def, row, index));
  });

  const add = document.createElement('button');
  add.type = 'button';
  add.className = 'recipe-add';
  add.textContent = '+ ингредиент';
  add.addEventListener('click', () => {
    const target = blockById(block.id);
    if (!target) return;
    const current = fieldRawValue(target, def).slice();
    const used = new Set(current.map(r => r.option));
    const free = def.options.find(o => !used.has(o.id)) || def.options[0];
    if (!free) return;
    current.push({ option: free.id, qty: '' });
    setFieldValue(target, def.id, current);
    commitChange();
    renderAll();
    saveToLocalStorage();
  });
  wrap.appendChild(add);
  wrap.appendChild(optionsLink(def));
  return wrap;
}

function recipeLine(block, def, row, index) {
  const line = document.createElement('div');
  line.className = 'recipe-line';

  const select = document.createElement('select');
  def.options.forEach(option => {
    const opt = document.createElement('option');
    opt.value = option.id;
    opt.textContent = option.name;
    if (option.id === row.option) opt.selected = true;
    select.appendChild(opt);
  });

  const qty = document.createElement('input');
  qty.type = 'text';
  qty.value = row.qty;
  qty.placeholder = 'кол-во';

  const del = document.createElement('button');
  del.type = 'button';
  del.className = 'cf-del';
  del.textContent = '✕';
  del.title = 'Убрать строку';

  const write = () => {
    const target = blockById(block.id);
    if (!target) return;
    const current = fieldRawValue(target, def).slice();
    if (!current[index]) return;
    current[index] = { option: select.value, qty: qty.value };
    setFieldValue(target, def.id, current);
    refreshNodeText(target);
  };

  select.addEventListener('change', () => { write(); commitChange(); saveToLocalStorage(); renderAll(); });
  qty.addEventListener('input', write);
  qty.addEventListener('change', () => { commitChange(); saveToLocalStorage(); renderAll(); });
  del.addEventListener('click', () => {
    const target = blockById(block.id);
    if (!target) return;
    const current = fieldRawValue(target, def).filter((_, i) => i !== index);
    setFieldValue(target, def.id, current);
    commitChange();
    renderAll();
    saveToLocalStorage();
  });

  line.appendChild(select);
  line.appendChild(qty);
  line.appendChild(del);
  return line;
}

function optionsLink(def) {
  const tools = document.createElement('div');
  tools.className = 'cf-tools';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn';
  btn.textContent = 'Варианты…';
  btn.title = `Редактировать список вариантов поля «${def.name}»`;
  btn.addEventListener('click', () => openOptionsDialog(def.id));
  tools.appendChild(btn);
  const count = document.createElement('span');
  count.className = 'cf-empty';
  count.textContent = `вариантов: ${(def.options || []).length}`;
  tools.appendChild(count);
  return tools;
}

/** "Show on block" switches for title, description and every field of the type. */
function buildVisibilityList(block) {
  const wrap = document.getElementById('visibility-list');
  const frag = document.createDocumentFragment();
  const defs = fieldDefsForType(block.type);

  const add = (key, label, checked, isField) => {
    const item = document.createElement('label');
    item.className = 'vis-item' + (isField ? ' vis-field' : '');
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = checked;
    cb.dataset.key = key;
    cb.addEventListener('change', () => {
      if (isField) setFieldVisible(block.type, key, cb.checked);
      else setBuiltInVisible(block.type, key, cb.checked);
      commitChange();
      renderAll();
      saveToLocalStorage();
    });
    item.appendChild(cb);
    item.appendChild(document.createTextNode(label));
    frag.appendChild(item);
  };

  add('title', 'Заголовок', builtInVisible(block.type, 'title'), false);
  add('description', 'Описание', builtInVisible(block.type, 'description'), false);
  defs.forEach(def => add(def.id, def.name, fieldVisible(block.type, def.id), true));

  wrap.replaceChildren(frag);
}

function setFieldHint(blocks) {
  const hint = document.getElementById('field-hint');
  if (!blocks.length) {
    hint.textContent = '';
    return;
  }
  const types = [...new Set(blocks.map(b => b.type))];
  if (types.length > 1) {
    hint.textContent = 'Дополнительные поля задаются для одного типа блока.';
    return;
  }
  const def = typeDefinition(types[0]);
  hint.textContent = `Поля и их видимость ниже общие для всех блоков типа «${def.label}».`;
}

/** New field definition for the selected block's type; every such block gets the input. */
function addFieldFromInspector() {
  const blocks = selectedBlocks();
  if (blocks.length !== 1) {
    setStatus('Выберите один блок, чтобы добавить поле', 2000);
    return;
  }
  const input = document.getElementById('new-field-name');
  const kindSelect = document.getElementById('new-field-kind');
  const name = input.value.trim();
  if (!name) {
    input.focus();
    setStatus('Введите название поля', 1800);
    return;
  }
  const block = blocks[0];
  const def = addFieldDef(block.type, name, kindSelect.value, true);
  input.value = '';
  kindSelect.value = 'text';
  commitChange();
  renderInspectorFields(block, def.id);
  setStatus(`Поле «${name}» (${FIELD_KINDS[def.kind].label}) добавлено`, 2000);
  saveToLocalStorage();
  if (def.kind === 'list-custom') openAttrsDialog(def.id);
  else if (FIELD_KINDS[def.kind].options) openOptionsDialog(def.id);
}

function renderInspectorFields(block, focusDefId) {
  syncInspector();
  if (!focusDefId) return;
  const el = document.querySelector(`#insp-fields input[data-def="${focusDefId}"]`);
  if (el) el.focus();
}

/** Cheap on-canvas refresh of one block's label when a field value changes. */
function refreshNodeText(block) {
  const el = blockLayerEl.querySelector(`.node[data-id="${block.id}"]`);
  if (!el) return;
  const text = el.querySelector('.node-text');
  if (!text) return;
  text.querySelectorAll('.node-field, .node-field-image, .node-field-chips, .node-field-recipe').forEach(n => n.remove());
  if (block.title) {
    const title = text.querySelector('.node-title');
    if (title) title.hidden = !builtInVisible(block.type, 'title');
  }
  if (block.description) {
    const desc = text.querySelector('.node-desc');
    if (desc) desc.hidden = !builtInVisible(block.type, 'description');
  }
  fieldDefsForType(block.type).forEach(f => {
    if (!fieldVisible(block.type, f.id)) return;
    appendFieldContent(text, block, f);
  });
  fitNodeText(el, block);
}

function syncGeometryFields() {
  const blocks = selectedBlocks();
  if (blocks.length !== 1) return;
  const b = blocks[0];
  setGeomField(inspX, b.x);
  setGeomField(inspY, b.y);
  setGeomField(inspW, b.w);
  setGeomField(inspH, b.h);
  setGeomField(inspAngle, b.angle || 0);
}

function bindInspector() {
  inspTitle.addEventListener('input', () => {
    const blocks = selectedBlocks();
    if (!blocks.length) return;
    blocks.forEach(b => { b.title = inspTitle.value; });
    refreshSelectedLabels();
  });
  inspTitle.addEventListener('change', () => {
    commitChange();
    saveToLocalStorage();
    renderAll();
  });

  inspDesc.addEventListener('input', () => {
    const blocks = selectedBlocks();
    if (!blocks.length) return;
    blocks.forEach(b => { b.description = inspDesc.value; });
    refreshSelectedLabels();
  });
  inspDesc.addEventListener('change', () => {
    commitChange();
    saveToLocalStorage();
    renderAll();
  });

  const geometryInputs = [
    [inspX, 'x'], [inspY, 'y'], [inspW, 'w'], [inspH, 'h'], [inspAngle, 'angle']
  ];
  geometryInputs.forEach(([el, key]) => {
    el.addEventListener('change', () => {
      const blocks = selectedBlocks();
      const value = parseFloat(el.value);
      if (!blocks.length || !Number.isFinite(value)) {
        syncInspector();
        return;
      }
      blocks.forEach(b => {
        if (key === 'w') b.w = Math.max(MIN_W, value);
        else if (key === 'h') b.h = Math.max(MIN_H, value);
        else if (key === 'angle') b.angle = ((value % 360) + 360) % 360;
        else b[key] = value;
      });
      commitChange();
      renderAll();
      saveToLocalStorage();
    });
  });

  document.getElementById('btn-del-block').addEventListener('click', deleteSelection);
  document.getElementById('btn-dup-block').addEventListener('click', duplicateSelection);
  document.getElementById('btn-del-edge').addEventListener('click', deleteSelection);

  document.getElementById('btn-add-field').addEventListener('click', addFieldFromInspector);
  document.getElementById('new-field-name').addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addFieldFromInspector();
    }
  });
  document.getElementById('insp-stroke-custom').addEventListener('input', e => {
    const blocks = selectedBlocks();
    if (!blocks.length) return;
    blocks.forEach(b => { b.stroke = e.target.value; });
    renderAll();
  });
  document.getElementById('insp-stroke-custom').addEventListener('change', () => {
    commitChange();
    saveToLocalStorage();
    renderAll();
  });

  edgeDir.addEventListener('change', () => {
    const edge = edgeById(doc.selection.edgeId);
    if (!edge) return;
    edge.direction = edgeDir.value;
    commitChange();
    renderAll();
    saveToLocalStorage();
  });

  edgeLabel.addEventListener('input', () => {
    const edge = edgeById(doc.selection.edgeId);
    if (!edge) return;
    edge.label = edgeLabel.value;
    renderEdges();
    syncInspector();
  });
  edgeLabel.addEventListener('change', () => {
    commitChange();
    saveToLocalStorage();
  });
}

/** Cheap update of on-canvas text while typing, without rebuilding the whole DOM. */
function refreshSelectedLabels() {
  doc.selection.blockIds.forEach(id => {
    const block = blockById(id);
    const el = blockLayerEl.querySelector(`.node[data-id="${id}"]`);
    if (!block || !el) return;
    const text = el.querySelector('.node-text');
    if (!text) return;
    let title = text.querySelector('.node-title');
    let desc = text.querySelector('.node-desc');
    if (!title) {
      title = document.createElement('div');
      title.className = 'node-title';
      text.prepend(title);
    }
    if (!desc) {
      desc = document.createElement('div');
      desc.className = 'node-desc';
      title.after(desc);
    }
    title.textContent = block.title;
    desc.textContent = block.description;
    desc.hidden = !block.description;
    refreshNodeText(block);
  });
  updateStatusBar();
}

/* ------------------------------------------------------------------ */
/* status bar / toasts                                                */
/* ------------------------------------------------------------------ */

let statusTimer = 0;

function setStatus(text, ms) {
  const el = document.getElementById('status-hint');
  if (!el) return;
  el.textContent = text;
  if (statusTimer) clearTimeout(statusTimer);
  if (ms) {
    statusTimer = setTimeout(() => {
      el.textContent = 'Готово';
      statusTimer = 0;
    }, ms);
  }
}

function updateStatusBar() {
  const left = document.getElementById('status-left');
  if (!left) return;
  const blocks = doc.state.blocks.length;
  const links = doc.state.edges.length;
  // Set as a skipped subtree: this text is built by code and must not be re-translated.
  left.dataset.i18nSkip = '';
  let text = currentLang() === 'ru'
    ? `Блоков: ${blocks} · Связей: ${links}`
    : `Blocks: ${blocks} · Links: ${links}`;
  if (doc.dirty) text += currentLang() === 'ru' ? ' · изменено' : ' · modified';
  left.textContent = text;
}

let savedTimer = 0;
function updateAutosaveStatus(savedAt, failed) {
  const el = document.getElementById('status-saved');
  if (!el) return;
  if (savedTimer) clearTimeout(savedTimer);
  savedTimer = 0;

  if (failed) {
    el.textContent = 'не сохранено — сохраните в JSON';
    el.className = 'err';
    el.title = 'Браузер не дал записать черновик (нет места или запрет file://). '
      + 'Скачайте схему в JSON, чтобы не потерять её.';
    return;
  }

  el.title = 'Черновик автоматически сохраняется в браузере';
  const time = savedAt ? new Date(savedAt) : new Date();
  const hh = String(time.getHours()).padStart(2, '0');
  const mm = String(time.getMinutes()).padStart(2, '0');
  const ss = String(time.getSeconds()).padStart(2, '0');
  el.textContent = `сохранено ${hh}:${mm}:${ss}`;
  el.className = 'ok';
  savedTimer = setTimeout(() => {
    el.textContent = 'автосохранение';
    el.className = '';
    savedTimer = 0;
  }, 4000);
}

function toast(message, isError) {
  let wrap = document.querySelector('.toast-wrap');
  if (!wrap) {
    wrap = document.createElement('div');
    wrap.className = 'toast-wrap';
    document.body.appendChild(wrap);
  }
  const el = document.createElement('div');
  el.className = 'toast' + (isError ? ' error' : '');
  el.textContent = message;
  wrap.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

function updateHistoryButtons() {
  const undoBtn = document.getElementById('btn-undo');
  const redoBtn = document.getElementById('btn-redo');
  if (undoBtn) undoBtn.disabled = doc.history.length < 2;
  if (redoBtn) redoBtn.disabled = doc.future.length === 0;
}

/* ------------------------------------------------------------------ */
/* top bar + zoom hud                                                 */
/* ------------------------------------------------------------------ */

function bindChrome() {
  document.getElementById('btn-undo').addEventListener('click', doUndo);
  document.getElementById('btn-redo').addEventListener('click', doRedo);
  document.getElementById('btn-save-json').addEventListener('click', saveJSON);
  document.getElementById('btn-save-md').addEventListener('click', saveMarkdown);
  document.getElementById('btn-save-png').addEventListener('click', savePNG);
  document.getElementById('btn-load').addEventListener('click', openLoadDialog);
  document.getElementById('btn-new').addEventListener('click', newDiagram);

  document.getElementById('zoom-in').addEventListener('click', () => setZoom(view.zoom * 1.15));
  document.getElementById('zoom-out').addEventListener('click', () => setZoom(view.zoom / 1.15));
  document.getElementById('zoom-label').addEventListener('click', () => setZoom(1));
  document.getElementById('zoom-fit').addEventListener('click', zoomToFit);

  nameInput.addEventListener('input', () => {
    doc.state.name = nameInput.value;
    doc.dirty = true;
    saveToLocalStorage();
  });
  nameInput.addEventListener('change', () => {
    saveToLocalStorage();
    setStatus('Имя схемы изменено', 1200);
  });

  fileInput.addEventListener('change', () => {
    const file = fileInput.files && fileInput.files[0];
    if (file) loadFromFile(file);
  });

  window.addEventListener('dragover', e => {
    if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) {
      e.preventDefault();
      stageEl.classList.add('drop-active');
    }
  });
  window.addEventListener('dragleave', e => {
    if (e.relatedTarget === null) stageEl.classList.remove('drop-active');
  });
  window.addEventListener('drop', e => {
    stageEl.classList.remove('drop-active');
    if (!e.dataTransfer || !e.dataTransfer.files || !e.dataTransfer.files.length) return;
    const file = e.dataTransfer.files[0];
    if (!/\.(json|md|markdown|txt)$/i.test(file.name)) return;
    e.preventDefault();
    loadFromFile(file);
  });

  scrollEl.addEventListener('scroll', () => {
    doc.state.view.scrollX = scrollEl.scrollLeft;
    doc.state.view.scrollY = scrollEl.scrollTop;
    saveViewToLocalStorage();
  });

  window.addEventListener('resize', () => {
    layoutWorld();
    renderOverlay();
  });
}

function newDiagram() {
  const count = doc.state.blocks.length + doc.state.edges.length;
  if (count > 0 && !window.confirm('Очистить схему? Текущая несохранённая схема будет потеряна.')) return;
  const name = doc.state.name;
  doc.state = createEmptyDocument(name);
  clearSelection();
  resetHistory();
  buildPalette();
  view.zoom = 1;
  scrollEl.scrollLeft = 0;
  scrollEl.scrollTop = 0;
  renderAll();
  applyLoadedView();
  saveViewToLocalStorage();
  saveToLocalStorage();
  setStatus('Новая схема', 1400);
}

function zoomToFit() {
  const bounds = contentBounds(60);
  if (!bounds) {
    view.zoom = 1;
    scrollEl.scrollLeft = 0;
    scrollEl.scrollTop = 0;
    layoutWorld();
    updateZoomLabel();
    return;
  }
  const zx = stageEl.clientWidth / bounds.w;
  const zy = stageEl.clientHeight / bounds.h;
  view.zoom = clamp(Math.min(zx, zy), 0.2, 1.6);
  layoutWorld();
  scrollEl.scrollLeft = Math.max(0, (bounds.x + bounds.w / 2) * view.zoom - stageEl.clientWidth / 2);
  scrollEl.scrollTop = Math.max(0, (bounds.y + bounds.h / 2) * view.zoom - stageEl.clientHeight / 2);
  updateZoomLabel();
  saveViewSoon();
}

let viewSaveTimer = 0;
function saveViewSoon() {
  clearTimeout(viewSaveTimer);
  viewSaveTimer = setTimeout(saveViewToLocalStorage, 400);
}

/** Viewport lives in a tiny side key so panning never rewrites the whole draft. */
function saveViewToLocalStorage() {
  if (typeof view === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY + ':view', JSON.stringify({
      zoom: view.zoom,
      scrollX: scrollEl.scrollLeft,
      scrollY: scrollEl.scrollTop
    }));
  } catch (err) {
    /* best effort */
  }
}

function loadViewFromLocalStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY + ':view');
    if (!raw) return false;
    const v = JSON.parse(raw);
    if (!Number.isFinite(v.zoom)) return false;
    view.zoom = clamp(v.zoom, 0.2, 3);
    layoutWorld();
    scrollEl.scrollLeft = Number.isFinite(v.scrollX) ? v.scrollX : 0;
    scrollEl.scrollTop = Number.isFinite(v.scrollY) ? v.scrollY : 0;
    updateZoomLabel();
    return true;
  } catch (err) {
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* demo layout + boot                                                 */
/* ------------------------------------------------------------------ */

function demoDiagram() {
  doc.state.name = 'Пример: оформление заказа';
  const start = addBlock('terminator', 120, 40, { title: 'Начало', description: '' });
  const input = addBlock('data', 108, 140, {
    title: 'Данные заказа',
    description: 'Пользователь выбирает товары и адрес доставки.'
  });
  const check = addBlock('decision', 112, 260, {
    title: 'Склад в наличии?',
    description: 'Проверяем остатки по каждому артикулу.'
  });
  const reject = addBlock('display', 112, 424, {
    title: 'Сообщить об отказе',
    description: 'Показываем, каких позиций не хватает.'
  });
  const reserve = addBlock('process', 400, 272, {
    title: 'Резерв товара',
    description: 'Блокируем позиции на складе на 15 минут.'
  });
  const pay = addBlock('process', 660, 160, {
    title: 'Оплата',
    description: 'Создаём платёж и ждём подтверждения.'
  });
  const sub = addBlock('subroutine', 660, 300, {
    title: 'Сборка заказа',
    description: 'Кладовщик комплектует посылку.'
  });
  const finish = addBlock('terminator', 900, 250, { title: 'Конец', description: '' });
  const note = addBlock('comment', 400, 60, {
    title: 'Комментарий',
    description: 'Ветка отказа возвращает пользователя в корзину.'
  });
  note.fill = 'transparent';

  // one custom type and its fields, so every field kind is visible on first run
  const customId = uid('ct');
  doc.state.blockTypes.push({
    id: customId,
    name: 'Проверка оплаты',
    shape: 'subroutine',
    fill: '#fff4e5',
    stroke: '#f79009',
    w: 210,
    h: 118
  });
  const ownerDef = addFieldDef(customId, 'Ответственный', 'text', true);
  const methodDef = addFieldDef(customId, 'Способ', 'list', true);
  addFieldOption(methodDef, 'Карта');
  addFieldOption(methodDef, 'СБП');
  addFieldOption(methodDef, 'Наличные');
  const flagDef = addFieldDef(customId, 'Метки', 'list-image', true);
  addFieldOption(flagDef, 'Срочно', '');
  addFieldOption(flagDef, 'Повтор', '');
  const check2 = addBlock(customId, 400, 440, {
    title: 'Оплата подтверждена?',
    description: 'Ждём ответа банка'
  });
  setFieldValue(check2, ownerDef.id, 'Петров');
  setFieldValue(check2, methodDef.id, [methodDef.options[0].id]);
  setFieldValue(check2, flagDef.id, [flagDef.options[0].id]);

  addEdge(start.id, input.id, 's', 'n');
  addEdge(input.id, check.id, 's', 'n');
  addEdge(check.id, reserve.id, 'e', 'w');
  addEdge(check.id, reject.id, 's', 'n');
  addEdge(reserve.id, pay.id, 'n', 'e');
  addEdge(pay.id, finish.id, 'e', 'n');
  addEdge(reserve.id, check2.id, 's', 'n');
  addEdge(check2.id, sub.id, 'e', 'w');
  addEdge(sub.id, finish.id, 'e', 's');
  addEdge(reject.id, finish.id, 'e', 'w');
  addEdge(note.id, check.id, 's', 'e').direction = 'none';

  const yes = doc.state.edges.find(e => e.from === check.id && e.to === reserve.id);
  if (yes) yes.label = 'да';
  const no = doc.state.edges.find(e => e.from === check.id && e.to === reject.id);
  if (no) no.label = 'нет';
}

function boot() {
  // Language first: the rest of the boot paints text that the observer would otherwise
  // translate twice. Default is English, the choice survives reloads.
  setLang(readStoredLang() || DEFAULT_LANG, { render: false });
  bindLanguageSwitch();
  startObserver();

  buildPalette();
  buildSwatches();
  bindInspector();
  bindChrome();
  bindTypeDialog();
  bindSkillsDialog();
  bindOptionsDialog();
  bindAttrsDialog();

  const restored = loadFromLocalStorage();
  if (!restored) demoDiagram();

  nameInput.value = doc.state.name;
  view.zoom = clamp(doc.state.view.zoom || 1, 0.2, 3);
  renderAll();
  applyLoadedView();
  scrollEl.scrollLeft = doc.state.view.scrollX || 0;
  scrollEl.scrollTop = doc.state.view.scrollY || 0;
  if (restored) loadViewFromLocalStorage();
  updateZoomLabel();
  resetHistory();
  buildPalette();
  renderAll();
  startAutosave();
  if (restored && doc.savedAt) updateAutosaveStatus(doc.savedAt);
  if (!restored) {
    view.zoom = 1;
    layoutWorld();
    scrollEl.scrollLeft = 0;
    scrollEl.scrollTop = 0;
    updateZoomLabel();
    toast('Открыта демо-схема. Своя схема — кнопка «Новая».', false);
    setStatus('Готово', 0);
  } else {
    setStatus('Готово', 0);
  }
  translateDocument();
}

/** Rebuilds every generated piece of UI in the active language. */
function onLanguageChanged() {
  buildPalette();
  buildSwatches();
  renderAll();
  syncInspector();
  updateStatusBar();
  updateZoomLabel();
  updateAutosaveStatus(doc.savedAt);
}

boot();
