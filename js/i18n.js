'use strict';

/**
 * Minimal i18n for DiagramForge.
 *
 * Russian source strings are the keys; English lives in `js/i18n-en.js`. Switch with
 * `setLang('en' | 'ru')`.
 *
 * Translation works on the rendered chrome, not on the data model:
 *   - every text node and `title` / `placeholder` / `aria-label` attribute is matched
 *     against the dictionary by its exact Russian text;
 *   - subtrees marked `data-i18n-skip` are never touched, so block titles, field values,
 *     custom type names and option labels stay exactly as the user typed them;
 *   - the original Russian text is remembered per node, so switching back to `ru` restores
 *     it without a reload.
 *
 * A MutationObserver keeps dynamically created UI (dialogs, status messages, palette rows)
 * translated as it appears.
 */

const LANG_STORAGE_KEY = 'diagram-editor:lang';
const LANGUAGES = ['en', 'ru'];
const DEFAULT_LANG = 'en';
const ATTRS = ['title', 'placeholder', 'aria-label'];

const i18n = {
  lang: DEFAULT_LANG,
  observer: null,
  busy: false
};

const originals = new WeakMap();

function normalizeLang(value) {
  return LANGUAGES.includes(value) ? value : DEFAULT_LANG;
}

function dictionary() {
  return typeof EN !== 'undefined' ? EN : {};
}

/**
 * Dictionary keys that describe runtime-built chrome, e.g.
 * "Добавлено: ${typeDefinition(type).label}". The source expression only shows which value
 * goes there, so each `${...}` becomes one capture group and the English side is filled from
 * the captured values in order. Keys whose literal part is too short to be specific enough
 * ("${name}: ${value}") are ignored: they would match user data.
 */
let templateTable = null;

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function templates() {
  if (templateTable) return templateTable;
  const table = dictionary();
  templateTable = [];
  Object.keys(table).forEach(key => {
    if (key.indexOf('${') < 0) return;
    const parts = key.split(/\$\{[^}]*\}/);
    if (parts.join('').trim().length < 6) return;
    const source = parts.map(escapeRegExp).join('(.+?)');
    templateTable.push({
      re: new RegExp('^' + source + '$'),
      value: table[key]
    });
  });
  return templateTable;
}

function fillTemplate(value, captures) {
  let index = 0;
  return value.replace(/\$\{[^}]*\}/g, () => (index < captures.length ? captures[index++] : ''));
}

function lookup(text) {
  const table = dictionary();
  if (table[text] !== undefined) return table[text];
  const table2 = templates();
  for (let i = 0; i < table2.length; i++) {
    const match = table2[i].re.exec(text);
    if (match) return fillTemplate(table2[i].value, match.slice(1));
  }
  return null;
}

function readStoredLang() {
  try {
    const raw = localStorage.getItem(LANG_STORAGE_KEY);
    return raw ? normalizeLang(raw) : '';
  } catch (err) {
    return '';
  }
}

/** Public helper for code that builds strings itself instead of relying on the DOM pass. */
function t(text) {
  if (!text || i18n.lang === 'ru') return text || '';
  return lookup(text) || text;
}

/* ------------------------------------------------------------------ */
/* DOM translation                                                    */
/* ------------------------------------------------------------------ */

function isSkipped(node) {
  let el = node.nodeType === 1 ? node : node.parentElement;
  while (el) {
    if (el.dataset && el.dataset.i18nSkip !== undefined) return true;
    if (el.tagName === 'SCRIPT' || el.tagName === 'STYLE') return true;
    el = el.parentElement;
  }
  return false;
}

function translateTextNode(node) {
  const source = originals.has(node) ? originals.get(node) : node.nodeValue;
  if (!source) return;

  const trimmed = source.trim();
  if (!trimmed) return;

  // Look up the trimmed text so keys never have to carry surrounding whitespace.
  const hit = lookup(trimmed);
  if (!hit) return;

  if (!originals.has(node)) originals.set(node, node.nodeValue);
  const leading = source.slice(0, source.indexOf(trimmed));
  const trailing = source.slice(source.indexOf(trimmed) + trimmed.length);
  const next = i18n.lang === 'ru'
    ? originals.get(node)
    : leading + hit + trailing;

  if (node.nodeValue !== next) node.nodeValue = next;
}

function translateAttributes(el) {
  ATTRS.forEach(attr => {
    const current = el.getAttribute(attr);
    if (current === null) return;
    const storeKey = '__i18n_' + attr;
    const source = el[storeKey] !== undefined ? el[storeKey] : current;
    if (!source) return;
    const hit = lookup(source.trim());
    if (!hit) return;
    if (el[storeKey] === undefined) el[storeKey] = source;
    const next = i18n.lang === 'ru' ? el[storeKey] : hit;
    if (el.getAttribute(attr) !== next) el.setAttribute(attr, next);
  });
}

function translateNode(root) {
  if (!root) return;
  if (root.nodeType === 3) {
    if (!isSkipped(root)) translateTextNode(root);
    return;
  }
  if (root.nodeType !== 1) return;
  if (isSkipped(root)) return;

  translateAttributes(root);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
    acceptNode(node) {
      if (isSkipped(node)) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    }
  });
  let node = walker.nextNode();
  while (node) {
    if (node.nodeType === 3) translateTextNode(node);
    else translateAttributes(node);
    node = walker.nextNode();
  }
}

function translateDocument() {
  if (i18n.busy) return;
  i18n.busy = true;
  try {
    translateNode(document.body);
    const title = document.querySelector('title');
    if (title) translateTextNode(title.firstChild || title);
  } finally {
    i18n.busy = false;
  }
}

function startObserver() {
  if (i18n.observer || typeof MutationObserver === 'undefined') return;
  i18n.observer = new MutationObserver(mutations => {
    if (i18n.busy) return;
    i18n.busy = true;
    try {
      mutations.forEach(m => {
        if (m.type === 'characterData') translateTextNode(m.target);
        else m.addedNodes.forEach(n => translateNode(n));
      });
    } finally {
      i18n.busy = false;
    }
  });
  i18n.observer.observe(document.body, { childList: true, subtree: true, characterData: true });
}

/* ------------------------------------------------------------------ */
/* language switching                                                 */
/* ------------------------------------------------------------------ */

function updateSwitcher() {
  document.querySelectorAll('[data-lang]').forEach(btn => {
    const active = btn.getAttribute('data-lang') === i18n.lang;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
}

function setLang(lang, options) {
  const next = normalizeLang(lang);
  const changed = next !== i18n.lang;
  i18n.lang = next;
  document.documentElement.lang = next;

  try {
    localStorage.setItem(LANG_STORAGE_KEY, next);
  } catch (err) {
    /* storage can be unavailable; the choice still applies for this session */
  }

  updateSwitcher();

  // Rebuild generated UI first, then translate the whole document so both code-built text
  // (status bar, palette) and static markup end up in the new language.
  if (changed && typeof onLanguageChanged === 'function') {
    onLanguageChanged();
  }
  translateDocument();
}

function currentLang() {
  return i18n.lang;
}

function bindLanguageSwitch() {
  document.querySelectorAll('[data-lang]').forEach(btn => {
    btn.addEventListener('click', () => setLang(btn.getAttribute('data-lang')));
  });
  updateSwitcher();
}
