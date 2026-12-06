---
name: diagram-reader
description: "Read and work with diagrams exported from DiagramForge (JSON or MD): map block types to shapes, read typed extra fields (text, image, single/multi list, list with pictures, recipe rows with quantities, custom column lists with defaults, read-only columns and saved row templates) and their visibility, walk edges with direction and sides, and report gaps. Use when the user attaches a diagram export or asks what a diagram means."
---

# Reading a DiagramForge export

The user attaches a `*.json` or `*.md` file exported from DiagramForge. Your job
is to understand the diagram and work with it without opening the editor.

## Step 1. Get the JSON

- `.json` is the diagram object itself.
- `.md` carries the same object in the last ```` ```diagram-json ```` block. Parse that.
  The surrounding Markdown tables are for people; do not trust them over the JSON.
- If parsing fails, say so and quote the first lines. Do not guess the structure.

PowerShell:

```powershell
$doc = Get-Content .\schema.json -Raw | ConvertFrom-Json
$doc.blocks.Count; $doc.blockTypes.name; $doc.fieldDefs.name
```

Node:

```js
const doc = JSON.parse(require('fs').readFileSync('schema.json', 'utf8'));
```

## Step 2. Build the type map

Custom block types are the structures. Extra fields are their characteristics, and each
field has a `kind` that decides how to read its value.

```js
const byId = new Map(doc.blocks.map(b => [b.id, b]));
const types = new Map((doc.blockTypes || []).map(t => [t.id, t]));
const fieldsOfType = new Map();
for (const f of doc.fieldDefs || []) {
  if (!fieldsOfType.has(f.type)) fieldsOfType.set(f.type, []);
  fieldsOfType.get(f.type).push(f);
}

/** Human-readable value of one field for one block. */
function fieldText(def, block) {
  const raw = (block.fields || {})[def.id];
  const kind = def.kind || 'text';
  const option = id => (def.options || []).find(o => o.id === id);

  if (kind === 'image') return raw ? 'изображение' : '';
  if (kind === 'list' || kind === 'list-image') {
    return (raw || []).map(id => (option(id) || {}).name).filter(Boolean).join(', ');
  }
  if (kind === 'list-image-qty') {
    return (raw || [])
      .map(row => {
        const o = option(row.option);
        if (!o) return '';
        return row.qty ? `${o.name} × ${row.qty}` : o.name;
      })
      .filter(Boolean)
      .join(', ');
  }
  return raw || '';
}

function describe(block) {
  const custom = types.get(block.type);
  const shape = custom ? custom.shape : block.type;  // built-in shape key
  const label = custom ? custom.name : block.title;
  const hidden = (doc.fieldDisplay || {})[block.type] || {};
  const fields = (fieldsOfType.get(block.type) || []).map(def => ({
    name: def.name,
    kind: def.kind || 'text',
    value: fieldText(def, block),
    shown: hidden[def.id] !== false,
    options: (def.options || []).map(o => o.name)
  }));
  return { label, shape, title: block.title, description: block.description, fields };
}
```

A field declared for a type appears on **every** block of that type. A missing key in
`blocks[].fields` means "not filled in", not "empty string".

## Field kinds and what they mean

| `kind` | Value shape | Reading rule |
| --- | --- | --- |
| `text` | string | plain text |
| `image` | data URL string | one picture drawn in the block |
| `list` | array of option ids | join option names; `multi: false` means at most one |
| `list-image` | array of option ids | each option has `.image`; mention pictures exist |
| `list-image-qty` | array of `{ option, qty }` | recipe row: name plus quantity |
| `list-custom` | array of `{ id, values }` | user columns; names and kinds come from `def.attrs` |

- Option ids only make sense against `fieldDefs[].options`. If an id is missing there,
  the value is stale — report it, do not invent a name.
- For `list-custom`, read columns from `def.attrs`: `name`, `type` (`text`/`number`/`image`),
  `editable`, `default`. A value missing in `rows[].values` falls back to the column
  `default`. `editable: false` means the block cannot change it — it is template data.
- On `list-custom` the `options` array holds **row templates**: `{ id, name, values }`.
  They describe ready-made rows, not choices. Report them as a template list when useful.
- `image` values are data URLs. Never try to open them as files; they are the picture.
- `fieldDisplay[type][fieldId] === false` hides a field on the canvas. The value is still
  present in `blocks[].fields`: read it, but do not claim it is visible on the block.
  Missing keys and `fieldDisplay` itself mean "visible".

```js
function customListText(def, block) {
  const rows = (block.fields || {})[def.id] || [];
  return rows.map(row => (def.attrs || []).map(attr => {
    const value = row.values && row.values[attr.id] !== undefined
      ? row.values[attr.id]
      : (attr.default || '');
    if (!value) return '';
    return attr.type === 'image' ? `${attr.name}: изображение` : `${attr.name}: ${value}`;
  }).filter(Boolean).join(', ')).filter(Boolean).join('; ');
}
```

## Step 3. Walk the graph

```js
const outgoing = new Map();
const incoming = new Map();
for (const e of doc.edges) {
  if (!byId.has(e.from) || !byId.has(e.to)) continue;  // dangling reference
  if (!outgoing.has(e.from)) outgoing.set(e.from, []);
  outgoing.get(e.from).push(e);
  if (!incoming.has(e.to)) incoming.set(e.to, []);
  incoming.get(e.to).push(e);
}
```

- Entry point: a `terminator` titled like "Начало", or a node with no incoming edges.
- Branches: `decision` blocks; conditions are `edges[].label` (`да` / `нет` / …).
- Respect `edges[].direction`: `forward` points at `to`, `backward` points at `from`,
  `both` at each end, `none` has no arrowheads (usually an annotation link).
- `fromSide` / `toSide` are `n`, `e`, `s`, `w` on the **unrotated** block; `angle` only
  affects how it looks.

## Step 4. Keep the semantics

- **`type` matters more than colour.** Custom blocks are coloured by their type; colour
  says nothing about the role.
- **`fields` are characteristics, not decoration.** Always carry them into your report
  next to the block name.
- **`comment`** is an annotation, usually linked with `direction: "none"`. It is not a
  process step.
- **`connector`** is a circle that breaks a long line; look for the block it refers to.
- **`view`** is editor pan/zoom state and irrelevant to the logic.

## Step 5. What to report

1. Custom blocks: name, shape, extra fields with their values **and kind**
   (`text`, `image`, `list`, `list-image`, `list-image-qty`, `list-custom`).
2. Recipe fields (`list-image-qty`): list ingredients with quantities.
3. Custom lists (`list-custom`): print rows column by column, keeping column names and
   types; mark columns with `editable: false` as fixed template data. Mention the saved
   row templates (`options[].name`) if they exist.
4. Flow: the ordered steps, branches and their conditions.
5. Blocks with unfilled fields (declared in `fieldDefs`, missing in `blocks[].fields`).
6. Fields hidden by `fieldDisplay` — say they exist but are not shown on the block.
7. Data problems: edges pointing at missing ids, duplicate ids, block field ids that are
   not in `fieldDefs`, option ids that are not in `fieldDefs[].options`, row values whose
   column id is not in `fieldDefs[].attrs`, `decision` with no outgoing edges,
   `terminator` with no incoming edges.

## Step 6. Editing an export

- Keep `version` as it is (`3`).
- New custom block: a `blockTypes` entry with a fresh `id`; its characteristics are
  `fieldDefs` entries with `type: <that id>`, each with an explicit `kind`. List kinds
  also need `options`; `multi` decides single or multiple choice.
- Write values into `blocks[].fields` keyed by field **id**, in the shape the kind
  requires:
  - `text` / `image` → string;
  - `list` / `list-image` → array of option ids;
  - `list-image-qty` → `[{ "option": "o_...", "qty": "200 г" }]`;
  - `list-custom` → `[{ "id": "r_...", "values": { "<attrId>": "value" } }]`, with the
    columns declared in `fieldDefs[].attrs` (`type`, `editable`, `default`).
- To hide a field on the canvas add `fieldDisplay: { "<type>": { "<fieldId>": false } }`;
  drop the entry (or set `true`) to show it again.
- Keep coordinates `>= 0` and do not overlap blocks.
- Before returning the file, check that every `edges[].from` / `to` exists in `blocks[]`,
  that every option id used in `fields` exists in the matching `fieldDefs[].options`, and
  that every `list-custom` row key exists in `fieldDefs[].attrs`.

The result loads back through "Загрузить" in the editor or by dropping the file on it.
