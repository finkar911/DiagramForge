---
name: diagram-format
description: "DiagramForge export format (version 3): custom block types are the structures, their characteristics are typed fields (text, image, single/multi list, list with pictures, recipe rows with quantities, or custom user-defined columns with defaults, read-only columns and saved row templates) plus per-type visibility, with edges carrying sides and direction. Use when you need the exact meaning of a diagram JSON/MD field, or when validating an export before reading or writing it."
---

# DiagramForge export format

One file describes the whole diagram. Current version is `2`; version `1` files
(without `blockTypes` and `fieldDefs`) still load.

```json
{
  "version": 3,
  "name": "Схема",
  "view": { "zoom": 1, "scrollX": 0, "scrollY": 0 },
  "blockTypes": [
    { "id": "ct_payment", "name": "Проверка оплаты", "shape": "subroutine",
      "fill": "#fff4e5", "stroke": "#f79009", "w": 210, "h": 118 }
  ],
  "fieldDefs": [
    { "id": "f_owner", "type": "ct_payment", "name": "Ответственный",
      "kind": "text", "multi": true, "options": [] },
    { "id": "f_method", "type": "ct_payment", "name": "Способ",
      "kind": "list", "multi": true,
      "options": [ { "id": "o_card", "name": "Карта", "image": "" } ] }
  ],
  "fieldDisplay": { "ct_payment": { "f_method": false } },
  "blocks": [
    { "id": "b_check", "type": "ct_payment", "x": 120, "y": 150, "w": 210, "h": 118,
      "angle": 0, "title": "Оплата прошла?", "description": "Ждём ответа банка",
      "fill": "#fff4e5", "stroke": "",
      "fields": { "f_owner": "Петров", "f_method": ["o_card"] } }
  ],
  "edges": [
    { "id": "e_1", "from": "b_start", "to": "b_check",
      "fromSide": "s", "toSide": "n", "direction": "forward", "label": "да" }
  ]
}
```

## Top level

| Key | Type | Meaning |
| --- | --- | --- |
| `version` | number | `3` for the current format (`1`, `2` still load) |
| `name` | string | diagram name |
| `view` | object | editor zoom and scroll, no meaning for the diagram |
| `blockTypes` | array | custom block types (the structures the user defined) |
| `fieldDefs` | array | extra fields (characteristics) declared per type |
| `fieldDisplay` | object | which fields are shown on the canvas, per type |
| `blocks` | array | block instances on the canvas |
| `edges` | array | directed connections |

## Two layers: structure and characteristics

This is the part that is easy to get wrong:

1. **`blockTypes[]` is the structure.** The user creates a custom block (for example
   "Проверка оплаты"), picks a shape, fill, border colour and default size. Every
   instance on the canvas points at that type through `blocks[].type`.
2. **`fieldDefs[]` are the characteristics of the structure.** An extra field is declared
   for a type (`fieldDefs[].type`) and is then available on **every** block of that type.
   Values are stored per block in `blocks[].fields`, keyed by `fieldDefs[].id`.

So a structure is read as: `blocks[].type` → find it in `blockTypes` → take all
`fieldDefs` whose `type` matches → fill in values from `blocks[].fields`.

Built-in shapes can have extra fields too: then `fieldDefs[].type` is the built-in key.

## Field kinds

`fieldDefs[].kind` selects the value shape. Missing `kind` means `text` (format v1/v2).

| `kind` | `blocks[].fields[id]` value | Notes |
| --- | --- | --- |
| `text` | string | plain text |
| `image` | string (data URL) | one picture, drawn inside the block |
| `list` | array of option ids | text list, one or more values |
| `list-image` | array of option ids | each option carries `image` |
| `list-image-qty` | array of `{ option, qty }` | recipe rows: option plus quantity |
| `list-custom` | array of `{ id, values }` | user-defined columns, see below |

Every option id points at `fieldDefs[].options[]`:

```json
{ "id": "f_decoration", "type": "ct_cake", "name": "Украшения",
  "kind": "list-image", "multi": true,
  "options": [
    { "id": "o_candle", "name": "Свеча", "image": "data:image/png;base64,..." },
    { "id": "o_berry",  "name": "Ягода", "image": "" }
  ] }
```

`multi` (`true` by default) decides whether the user can pick several options. When it is
`false`, readers should expect at most one id in the array. `options` is empty for
`text`, `image` and `list-custom`.

### Custom list (`list-custom`)

The columns live in `fieldDefs[].attrs`; a row stores values under column ids:

```json
{ "kind": "list-custom",
  "attrs": [
    { "id": "a_name",  "name": "Наименование", "type": "text",   "editable": true,  "default": "" },
    { "id": "a_qty",   "name": "Количество",   "type": "number", "editable": true,  "default": "1" },
    { "id": "a_fixed", "name": "Код",          "type": "text",   "editable": false, "default": "A-1" },
    { "id": "a_pic",   "name": "Картинка",     "type": "image",  "editable": true,  "default": "" }
  ],
  "fields": { "f_products": [
    { "id": "r_1", "values": { "a_name": "Свёкла", "a_qty": "2", "a_pic": "data:image/png;base64,..." } }
  ] } }
```

- `attrs[].type`: `text`, `number`, `image`.
- `attrs[].editable: false` means the value cannot be edited on a block; only the template
  (`default`) provides it. Readers must not treat such a value as user input.
- `attrs[].default` fills a new row. A missing key in `rows[].values` means "use the
  column default".
- `options` on a `list-custom` field are **row templates**: each has `name` and `values`
  (a set of column values). The editor adds such a template to a block as one ready row.
  The template's own `image` is unused; a picture lives in an `image` column inside `values`.

```json
"options": [
  { "id": "o_muka", "name": "Мука", "image": "",
    "values": { "a_name": "Мука", "a_qty": "500" } }
]
```

Images are data URLs inside the JSON, already downscaled by the editor (about 640 px for
block images, 240 px for option pictures). Do not treat them as file paths and do not
rewrite them unless asked — they are the only copy of the picture.

## Field visibility (`fieldDisplay`)

`fieldDisplay` maps a type to the visibility of its on-canvas content:

```json
"fieldDisplay": { "ct_cake": { "title": true, "description": false, "f_decoration": true } }
```

- Keys are `title`, `description`, or a `fieldDefs[].id`.
- A missing key means **visible**. Only explicit `false` hides something.
- The map is per **type**, so every block of that type shows the same set of fields.
  Values themselves are still per block.

When you describe or edit a diagram, respect `fieldDisplay`: an agent reading the export
should still see hidden values in `blocks[].fields`, but must not claim they appear on the
block.

## Built-in shapes

`blocks[].type` is either one of these keys or an `id` from `blockTypes`.
`blockTypes[].shape` must be one of the keys below.

| Key | Shape |
| --- | --- |
| `process` | rectangle, action |
| `decision` | diamond, condition / branch |
| `terminator` | rounded capsule, start or end |
| `subroutine` | rectangle with double side bars, subprogram |
| `data` | parallelogram, input/output |
| `display` | display shape, output to screen |
| `loop` | hexagon, for-loop |
| `connector` | circle, link to another part |
| `comment` | no frame, text annotation |

## Block (`blocks[]`)

| Key | Type | Meaning |
| --- | --- | --- |
| `id` | string | unique id |
| `type` | string | built-in shape key or an `id` from `blockTypes` |
| `x`, `y` | number | top-left corner in world coordinates, `>= 0` |
| `w`, `h` | number | size, at least 44 × 30 |
| `angle` | number | clockwise rotation in degrees |
| `title` | string | heading |
| `description` | string | description |
| `fill` | string | `#rrggbb` or `transparent` |
| `stroke` | string | `#rrggbb`, or `""` to inherit the type border colour |
| `fields` | object | extra field id → string value; empty values are omitted |

## Custom block type (`blockTypes[]`)

| Key | Type | Meaning |
| --- | --- | --- |
| `id` | string | unique type id, never equal to a built-in shape key |
| `name` | string | name shown in the palette |
| `shape` | string | one of the built-in shapes |
| `fill` | string | default fill |
| `stroke` | string | default border colour |
| `w`, `h` | number | size used when the block is added |

## Extra field (`fieldDefs[]`)

| Key | Type | Meaning |
| --- | --- | --- |
| `id` | string | unique field id |
| `type` | string | owning type: built-in key or a custom type id |
| `name` | string | field label |
| `kind` | string | `text`, `image`, `list`, `list-image`, `list-image-qty`, `list-custom` |
| `multi` | boolean | list fields only: several values allowed (default `true`) |
| `options` | array | option fields: `{ id, name, image }`; `list-custom`: row templates `{ id, name, values }` |
| `attrs` | array | `list-custom` only: `{ id, name, type, editable, default }` |

The same `name` can appear for different types; those are different fields with different
`id`s. Values live in `blocks[].fields[<field id>]`.

## Edge (`edges[]`)

| Key | Type | Meaning |
| --- | --- | --- |
| `id` | string | unique id |
| `from`, `to` | string | block ids; self-links and dangling ids are invalid |
| `fromSide`, `toSide` | `n` \| `e` \| `s` \| `w` | block side **before** rotation |
| `direction` | `forward` \| `backward` \| `both` \| `none` | where the arrowheads point |
| `label` | string | text on the edge (`да`, `нет`, …) |

## Coordinates and ids

- Origin is the top-left corner of the infinite canvas; all coordinates are `>= 0`.
- Grid is 10 px, movement snaps to 5 px. Typical spacing: 100–160 px vertically,
  160–260 px horizontally.
- `angle` does not change `x`/`y`; they always describe the unrotated box.
- Id prefixes are not required, only uniqueness inside an array matters. The editor
  generates `b_…` (block), `e_…` (edge), `ct_…` (custom type), `f_…` (field).
- If a loaded file repeats an id, the editor renames the duplicates and the references to
  them are lost. Check uniqueness before loading.

## Markdown export

A `.md` export carries the same data in the last fenced block:

````
```diagram-json
{ ... }
```
````

That JSON is authoritative. The human-readable tables ("Свои блоки", "Блоки",
"Дополнительные поля") are for people; the editor reads the JSON.
