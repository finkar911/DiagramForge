'use strict';

/* ------------------------------------------------------------------ */
/* file helpers                                                       */
/* ------------------------------------------------------------------ */

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function safeFileName() {
  const base = (doc.state.name || 'diagram')
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(/\s+/g, '_')
    .slice(0, 80);
  return base || 'diagram';
}

/* ------------------------------------------------------------------ */
/* JSON                                                               */
/* ------------------------------------------------------------------ */

function saveJSON() {
  const text = JSON.stringify(toSerializable(), null, 2);
  downloadBlob(new Blob([text], { type: 'application/json;charset=utf-8' }), safeFileName() + '.json');
  doc.dirty = false;
  saveToLocalStorage();
  updateStatusBar();
  setStatus('JSON сохранён', 1600);
}

/* ------------------------------------------------------------------ */
/* Markdown                                                           */
/* ------------------------------------------------------------------ */

const TYPE_TITLES = {
  process: 'Блок',
  decision: 'Условие',
  terminator: 'Начало / конец',
  subroutine: 'Подпрограмма',
  data: 'Ввод / вывод',
  display: 'Дисплей',
  loop: 'Цикл for',
  connector: 'Ссылка',
  comment: 'Текст / комментарий'
};

function blockName(b) {
  return b.title || typeDefinition(b.type).label || b.type;
}

function toMarkdown() {
  const data = toSerializable();
  const lines = [];
  lines.push('# ' + (doc.state.name || t('Схема')));
  lines.push('');
  lines.push(t('_Экспорт DiagramForge. Блок ниже `diagram-json` хранит полное состояние схемы:'));
  lines.push('position, size, rotation, descriptions, custom block types, extra fields and links.');
  lines.push('Load it back to edit._');
  lines.push('');

  if (data.blockTypes.length) {
    lines.push('## ' + t('Свои блоки'));
    lines.push('');
    lines.push(`| ${t('Название')} | ${t('Форма')} | ${t('Заливка')} | ${t('Окантовка')} | ${t('Ш')} | ${t('В')} |`);
    lines.push('| --- | --- | --- | --- | --- | --- |');
    data.blockTypes.forEach(tp => {
      lines.push(`| ${cell(tp.name)} | ${t(TYPE_TITLES[tp.shape] || tp.shape)} | ${tp.fill} | ${tp.stroke} | ${tp.w} | ${tp.h} |`);
    });
    lines.push('');
  }

  if (data.fieldDefs.length) {
    lines.push('## ' + t('Поля'));
    lines.push('');
    lines.push(`| ${t('Поле')} | ${t('Тип блока')} | ${t('Вид')} | ${t('Несколько')} | ${t('Вариантов')} | ${t('На блоке')} |`);
    lines.push('| --- | --- | --- | --- | --- | --- |');
    data.fieldDefs.forEach(f => {
      const typeName = TYPE_TITLES[f.type] || (data.blockTypes.find(x => x.id === f.type) || {}).name || f.type;
      const shown = fieldVisible(f.type, f.id) ? t('да') : t('нет');
      const columnCount = FIELD_KINDS[f.kind].attrs ? `, ${t('колонок')}: ${(f.attrs || []).length}` : '';
      lines.push(`| ${cell(f.name)} | ${cell(t(typeName))} | ${t(FIELD_KINDS[f.kind].label)} `
        + `| ${FIELD_KINDS[f.kind].options ? (f.multi === false ? t('нет') : t('да')) : '—'} `
        + `| ${(f.options || []).length}${columnCount} | ${shown} |`);
    });
    lines.push('');
  }

  lines.push('## ' + t('Блоки'));
  lines.push('');
  lines.push(`| # | ${t('Тип')} | ${t('Заголовок')} | ${t('Описание')} | X | Y | ${t('Ш')} | ${t('В')} | ${t('Угол')} |`);
  lines.push('| --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  data.blocks.forEach((b, i) => {
    const def = typeDefinition(b.type);
    lines.push(`| ${i + 1} | ${cell(def.custom ? def.custom.name : t(TYPE_TITLES[b.type] || b.type))} | ${cell(b.title)} | ${cell(b.description)} `
      + `| ${b.x} | ${b.y} | ${b.w} | ${b.h} | ${b.angle}° |`);
  });
  lines.push('');

  const withFields = data.blocks.filter(b => Object.keys(b.fields || {}).length);
  if (withFields.length) {
    const names = [];
    data.fieldDefs.forEach(f => {
      if (names.includes(f.name)) return;
      if (withFields.some(b => b.fields[f.id])) names.push(f.name);
    });
    lines.push('## ' + t('Дополнительные поля'));
    lines.push('');
    lines.push(`| ${t('Блок')} | ` + names.map(cell).join(' | ') + ' |');
    lines.push('| --- | ' + names.map(() => '---').join(' | ') + ' |');
    withFields.forEach(b => {
      const cells = names.map(name => {
        const defs = data.fieldDefs.filter(f => f.name === name && f.type === b.type);
        const value = defs.map(f => fieldTextForMarkdown(b, f)).filter(Boolean).join('; ');
        return cell(value);
      });
      lines.push('| ' + cell(blockName(b)) + ' | ' + cells.join(' | ') + ' |');
    });
    lines.push('');
  }

  const arrows = { forward: '→', backward: '←', both: '↔', none: '—' };
  lines.push('## ' + t('Связи'));
  lines.push('');
  lines.push(`| ${t('Откуда')} | ${t('Направление')} | ${t('Куда')} | ${t('Подпись')} |`);
  lines.push('| --- | --- | --- | --- |');
  data.edges.forEach(e => {
    const from = data.blocks.find(b => b.id === e.from);
    const to = data.blocks.find(b => b.id === e.to);
    if (!from || !to) return;
    lines.push(`| ${cell(blockName(from))} | ${arrows[e.direction] || '→'} | ${cell(blockName(to))} | ${cell(e.label)} |`);
  });
  lines.push('');

  if (data.blocks.some(b => b.description)) {
    lines.push('## ' + t('Описания'));
    lines.push('');
    data.blocks.forEach(b => {
      if (!b.description) return;
      lines.push(`### ${blockName(b)}`);
      lines.push('');
      lines.push(b.description);
      lines.push('');
    });
  }

  lines.push('## Mermaid');
  lines.push('');
  lines.push('```mermaid');
  lines.push('flowchart TD');
  data.blocks.forEach(b => {
    lines.push(`  ${mermaidId(b.id)}["${mermaidText(blockName(b))}"]`);
  });
  data.edges.forEach(e => {
    const arrow = e.direction === 'both' ? '<-->' : e.direction === 'none' ? '---'
      : e.direction === 'backward' ? '<--' : '-->';
    const label = e.label ? `|${mermaidText(e.label)}|` : '';
    lines.push(`  ${mermaidId(e.from)} ${arrow}${label} ${mermaidId(e.to)}`);
  });
  lines.push('```');
  lines.push('');

  lines.push('## ' + t('Данные схемы'));
  lines.push('');
  lines.push('```diagram-json');
  lines.push(JSON.stringify(data, null, 2));
  lines.push('```');
  lines.push('');

  return lines.join('\n');
}

function mermaidId(id) {
  return 'n' + String(id).replace(/[^A-Za-z0-9_]/g, '_');
}

function mermaidText(text) {
  return String(text || '').replace(/["\n\r]/g, ' ').trim();
}

function cell(text) {
  if (!text) return '';
  return String(text).replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>').trim();
}

/** Human-readable value for the Markdown table; images become a short marker. */
function fieldTextForMarkdown(block, def) {
  const kind = fieldKind(def);
  const value = fieldRawValue(block, def);
  if (kind === 'image') return value ? 'изображение' : '';
  if (kind === 'list' || kind === 'list-image') {
    return value.map(id => {
      const option = optionById(def, id);
      if (!option) return '';
      return kind === 'list-image' && option.image ? `${option.name} (изображение)` : option.name;
    }).filter(Boolean).join(', ');
  }
  if (kind === 'list-image-qty') {
    return value.map(row => {
      const option = optionById(def, row.option);
      if (!option) return '';
      const label = kind === 'list-image-qty' && option.image ? `${option.name} (изображение)` : option.name;
      return row.qty ? `${label} × ${row.qty}` : label;
    }).filter(Boolean).join(', ');
  }
  if (kind === 'list-custom') {
    const attrs = def.attrs || [];
    return value.map(row => {
      const parts = attrs.map(attr => {
        const raw = attrValue(row, attr);
        if (!raw) return '';
        if (attrType(attr) === 'image') return `${attr.name}: изображение`;
        return `${attr.name}: ${raw}`;
      }).filter(Boolean);
      return parts.length ? parts.join(', ') : '';
    }).filter(Boolean).join('; ');
  }
  return String(value || '');
}

function saveMarkdown() {
  const text = toMarkdown();
  // BOM keeps Cyrillic readable in older Windows editors (Notepad, Wordpad).
  downloadBlob(new Blob(['\uFEFF' + text], { type: 'text/markdown;charset=utf-8' }), safeFileName() + '.md');
  doc.dirty = false;
  saveToLocalStorage();
  updateStatusBar();
  setStatus('Markdown сохранён', 1600);
}

/* ------------------------------------------------------------------ */
/* PNG via canvas                                                     */
/* ------------------------------------------------------------------ */

const ARROW_SIZE = 9;

function norm(dx, dy) {
  const len = Math.hypot(dx, dy) || 1;
  return { x: dx / len, y: dy / len };
}

/** Preloads every image URL used by the diagram so the PNG can draw them synchronously. */
function preloadDiagramImages() {
  const urls = new Set();
  doc.state.blocks.forEach(block => {
    fieldDefsForType(block.type).forEach(def => {
      if (!fieldVisible(block.type, def.id)) return;
      const kind = fieldKind(def);
      const value = fieldRawValue(block, def);
      if (kind === 'image' && value) urls.add(value);
      if (kind === 'list-image' || kind === 'list-image-qty') {
        value.forEach(entry => {
          const option = optionById(def, typeof entry === 'object' ? entry.option : entry);
          if (option && option.image) urls.add(option.image);
        });
      }
      if (kind === 'list-custom') {
        value.forEach(row => {
          (def.attrs || []).forEach(attr => {
            if (attrType(attr) !== 'image') return;
            const src = attrValue(row, attr);
            if (src) urls.add(src);
          });
        });
      }
    });
    (block.fields && typeof block.fields === 'object' ? Object.keys(block.fields) : []).forEach(key => {
      const def = doc.state.fieldDefs.find(f => f.id === key);
      if (def && fieldKind(def) === 'image' && typeof block.fields[key] === 'string') {
        urls.add(block.fields[key]);
      }
    });
  });

  return Promise.all([...urls].map(url => new Promise(resolve => {
    const img = new Image();
    img.onload = () => resolve({ url, img });
    img.onerror = () => resolve(null);
    img.src = url;
  }))).then(results => {
    const map = new Map();
    results.forEach(r => { if (r) map.set(r.url, r.img); });
    return map;
  });
}

async function savePNG() {
  const bounds = contentBounds(40);
  if (!bounds) {
    setStatus('Нечего сохранять: схема пуста', 2000);
    return;
  }
  const scale = 2;
  const width = Math.ceil(bounds.w * scale);
  const height = Math.ceil(bounds.h * scale);
  if (width * height > 80e6) {
    setStatus('Схема слишком большая для PNG', 2400);
    return;
  }

  setStatus('Готовим PNG…', 0);
  const images = await preloadDiagramImages();

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  ctx.translate(-bounds.x, -bounds.y);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(bounds.x, bounds.y, bounds.w, bounds.h);
  drawGrid(ctx, bounds);

  doc.state.edges.forEach(edge => drawEdgeCanvas(ctx, edge));
  doc.state.blocks.forEach(block => drawBlockCanvas(ctx, block, images));
  drawScaleNote(ctx, bounds);

  canvas.toBlob(blob => {
    if (!blob) {
      setStatus('Не удалось создать PNG', 2400);
      return;
    }
    downloadBlob(blob, safeFileName() + '.png');
    setStatus('PNG сохранён', 1600);
  }, 'image/png');
}

function drawGrid(ctx, bounds) {
  ctx.save();
  ctx.strokeStyle = '#eef2f6';
  ctx.lineWidth = 1;
  const startX = Math.floor(bounds.x / 20) * 20;
  const startY = Math.floor(bounds.y / 20) * 20;
  ctx.beginPath();
  for (let x = startX; x < bounds.x + bounds.w; x += 20) {
    ctx.moveTo(x, bounds.y);
    ctx.lineTo(x, bounds.y + bounds.h);
  }
  for (let y = startY; y < bounds.y + bounds.h; y += 20) {
    ctx.moveTo(bounds.x, y);
    ctx.lineTo(bounds.x + bounds.w, y);
  }
  ctx.stroke();
  ctx.restore();
}

function drawScaleNote(ctx, bounds) {
  ctx.save();
  ctx.fillStyle = '#9aa6b2';
  ctx.font = '11px "Segoe UI", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(doc.state.name || '', bounds.x + bounds.w - 12, bounds.y + bounds.h - 12);
  ctx.restore();
}

function drawEdgeCanvas(ctx, edge) {
  const g = edgeGeometry(edge);
  if (!g) return;
  ctx.save();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(g.a.x, g.a.y);
  ctx.bezierCurveTo(g.c1.x, g.c1.y, g.c2.x, g.c2.y, g.b.x, g.b.y);
  ctx.stroke();

  const endDir = norm(g.b.x - g.c2.x, g.b.y - g.c2.y);
  const startDir = norm(g.a.x - g.c1.x, g.a.y - g.c1.y);
  if (edge.direction === 'forward' || edge.direction === 'both') {
    arrowHead(ctx, g.b.x, g.b.y, endDir.x, endDir.y, '#334155');
  }
  if (edge.direction === 'backward' || edge.direction === 'both') {
    arrowHead(ctx, g.a.x, g.a.y, startDir.x, startDir.y, '#334155');
  }

  if (edge.label) {
    ctx.font = '12px "Segoe UI", sans-serif';
    const tw = ctx.measureText(edge.label).width;
    const bw = tw + 14;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#dbe3ea';
    ctx.lineWidth = 1;
    roundRectCanvas(ctx, g.mid.x - bw / 2, g.mid.y - 10, bw, 20, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#34404d';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(edge.label, g.mid.x, g.mid.y + 0.5);
  }
  ctx.restore();
}

function arrowHead(ctx, x, y, dx, dy, color) {
  const size = ARROW_SIZE;
  const px = dx * size, py = dy * size;
  const nx = -dy * size * 0.45, ny = dx * size * 0.45;
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x - px + nx, y - py + ny);
  ctx.lineTo(x - px - nx, y - py - ny);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBlockCanvas(ctx, block, images) {
  const def = typeDefinition(block.type);
  const isComment = def.shapeKey === 'comment';
  ctx.save();
  ctx.translate(block.x + block.w / 2, block.y + block.h / 2);
  ctx.rotate((block.angle || 0) * Math.PI / 180);
  ctx.translate(-block.w / 2, -block.h / 2);

  if (!isComment) {
    const d = def.shape.path(block.w, block.h);
    if (d) {
      const p2d = new Path2D(d);
      ctx.fillStyle = block.fill && block.fill !== 'transparent' ? block.fill : '#ffffff';
      ctx.fill(p2d);
      ctx.strokeStyle = blockStroke(block) || '#2f3b47';
      ctx.lineWidth = 1.5;
      ctx.stroke(p2d);
    }
  }

  const ink = def.shape.ink(block.w, block.h);
  drawTextBlock(ctx, block, ink, isComment, images || new Map());
  ctx.restore();
}

function drawTextBlock(ctx, block, ink, isComment, images) {
  let titleSize = isComment ? 14 : 13;
  let descSize = isComment ? 12 : 11;
  const showTitle = !!block.title && builtInVisible(block.type, 'title');
  const showDesc = !!block.description && builtInVisible(block.type, 'description');

  // Build the rows once, mirroring appendFieldContent in render.js.
  const extraRows = [];
  let imageEntry = null;
  fieldDefsForType(block.type).forEach(def => {
    if (!fieldVisible(block.type, def.id)) return;
    const kind = fieldKind(def);
    const value = fieldRawValue(block, def);
    if (kind === 'image') {
      const img = value ? images.get(value) : null;
      if (img) imageEntry = img;
      return;
    }
    if (kind === 'list') {
      const names = value.map(id => optionById(def, id)).filter(Boolean).map(o => o.name);
      if (names.length) extraRows.push(`${def.name}: ${names.join(', ')}`);
      return;
    }
    if (kind === 'list-image') {
      const options = value.map(id => optionById(def, id)).filter(Boolean);
      if (options.length) extraRows.push(`${def.name}: ${options.map(o => o.name).join(', ')}`);
      return;
    }
    if (kind === 'list-image-qty') {
      const rows = value
        .map(row => ({ option: optionById(def, row.option), qty: row.qty }))
        .filter(row => row.option);
      if (rows.length) {
        extraRows.push(`${def.name}: ` + rows
          .map(row => row.qty ? `${row.option.name} × ${row.qty}` : row.option.name)
          .join(', '));
      }
      return;
    }

    if (kind === 'list-custom') {
      const attrs = def.attrs || [];
      const lines = value
        .map(row => {
          const parts = attrs
            .filter(attr => attrType(attr) !== 'image')
            .map(attr => attrValue(row, attr))
            .filter(Boolean);
          return parts.join(' · ');
        })
        .filter(Boolean);
      if (lines.length) extraRows.push(`${def.name}: ${lines.join('; ')}`);
      // first picture column of the first row becomes a small preview thumbnail
      if (!imageEntry && attrs.some(attr => attrType(attr) === 'image')) {
        for (const row of value) {
          const imgAttr = attrs.find(attr => attrType(attr) === 'image' && attrValue(row, attr));
          if (!imgAttr) continue;
          const img = images.get(attrValue(row, imgAttr));
          if (img) { imageEntry = img; break; }
        }
      }
      return;
    }

    const text = String(value || '');
    if (text) extraRows.push(`${def.name}: ${text}`);
  });
  const imageH = imageEntry ? Math.min(50, ink.h * 0.42) + 4 : 0;
  let titleLines = [];
  let descLines = [];
  let extraLines = [];
  let total = 0;

  // Each extra row is wrapped on its own so fields stay on separate lines like on canvas.
  const wrapExtra = size => extraRows.flatMap(row =>
    wrapLines(ctx, row, ink.w, `${size}px "Segoe UI", sans-serif`, 400));

  for (let guard = 0; guard < 12; guard++) {
    titleLines = showTitle
      ? wrapLines(ctx, block.title, ink.w, `${titleSize}px "Segoe UI", sans-serif`, 600)
      : [];
    descLines = showDesc
      ? wrapLines(ctx, block.description, ink.w, `${descSize}px "Segoe UI", sans-serif`, 400)
      : [];
    extraLines = extraRows.length ? wrapExtra(descSize) : [];
    const lineH = titleSize * 1.25;
    const descH = descSize * 1.25;
    const bodyLines = descLines.length + extraLines.length;
    total = titleLines.length * lineH + (bodyLines ? bodyLines * descH + 2 : 0) + imageH;
    if (total <= ink.h || (titleSize <= 8 && descSize <= 8)) break;
    if (titleSize > 8) titleSize -= 1;
    if (descSize > 8) descSize -= 1;
  }

  const lineH = titleSize * 1.25;
  const descH = descSize * 1.25;
  let y = ink.y + Math.max(0, (ink.h - total) / 2);
  const cx = ink.x + ink.w / 2;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#1f2933';
  ctx.font = `600 ${titleSize}px "Segoe UI", sans-serif`;
  titleLines.forEach(line => {
    ctx.fillText(line, cx, y + lineH / 2, ink.w);
    y += lineH;
  });
  if (descLines.length || extraLines.length) {
    y += 2;
    ctx.fillStyle = '#5b6875';
    ctx.font = `400 ${descSize}px "Segoe UI", sans-serif`;
    descLines.forEach(line => {
      ctx.fillText(line, cx, y + descH / 2, ink.w);
      y += descH;
    });
    extraLines.forEach(line => {
      ctx.fillText(line, cx, y + descH / 2, ink.w);
      y += descH;
    });
  }

  if (imageEntry && imageH) {
    const maxH = imageH - 4;
    const ratio = imageEntry.width / imageEntry.height;
    let drawH = maxH;
    let drawW = drawH * ratio;
    if (drawW > ink.w) {
      drawW = ink.w;
      drawH = drawW / ratio;
    }
    ctx.drawImage(imageEntry, ink.x + (ink.w - drawW) / 2, ink.y + ink.h - drawH, drawW, drawH);
  }
}

function wrapLines(ctx, text, maxWidth, font, weight) {
  ctx.font = (weight ? weight + ' ' : '') + font;
  const words = String(text).replace(/\r/g, '').split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  words.forEach(word => {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width <= maxWidth || !line) {
      line = test;
    } else {
      lines.push(line);
      line = word;
    }
  });
  if (line) lines.push(line);
  return lines;
}

function roundRectCanvas(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/* ------------------------------------------------------------------ */
/* load                                                               */
/* ------------------------------------------------------------------ */

function openLoadDialog() {
  const input = document.getElementById('file-input');
  input.value = '';
  input.click();
}

function guessJsonFromText(text) {
  const trimmed = text.trim();
  if (!trimmed) throw new Error('Файл пуст');
  if (trimmed.startsWith('{')) return JSON.parse(trimmed);

  const fenced = trimmed.match(/```(?:diagram-json|json)\s*\n([\s\S]*?)\n```/i);
  if (fenced) return JSON.parse(fenced[1]);

  const first = trimmed.indexOf('{');
  const last = trimmed.lastIndexOf('}');
  if (first >= 0 && last > first) {
    try { return JSON.parse(trimmed.slice(first, last + 1)); } catch (err) { /* fall through */ }
  }
  throw new Error('Не найден JSON схемы в файле');
}

async function loadFromFile(file) {
  try {
    const text = await file.text();
    const raw = guessJsonFromText(text);
    loadDocument(raw);
    const blockCount = doc.state.blocks.length;
    nameInput.value = doc.state.name;
    buildPalette();
    applyLoadedView();
    renderAll();
    if (typeof saveViewToLocalStorage === 'function') saveViewToLocalStorage();
    saveToLocalStorage();
    setStatus(`Загружено: ${file.name} · блоков ${blockCount}`, 2600);
  } catch (err) {
    setStatus('Ошибка загрузки: ' + err.message, 4000);
    toast('Не удалось загрузить схему: ' + err.message, true);
  }
}

function applyLoadedView() {
  const v = doc.state.view;
  view.zoom = clamp(v.zoom || 1, 0.2, 3);
  layoutWorld();
  scrollEl.scrollLeft = v.scrollX || 0;
  scrollEl.scrollTop = v.scrollY || 0;
  updateZoomLabel();
}

/** Reads the current pan/zoom back out of the DOM so it can be saved. */
function captureView() {
  doc.state.view.zoom = view.zoom;
  doc.state.view.scrollX = scrollEl.scrollLeft;
  doc.state.view.scrollY = scrollEl.scrollTop;
}
