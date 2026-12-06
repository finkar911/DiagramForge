# DiagramForge

**A single-file, offline flowchart and diagram editor with typed block attributes and
built-in skills for AI agents.**

Open `index.html` and draw. No build, no server, no install, no network. Everything lives
in one folder, all state goes to `localStorage` and to plain JSON/Markdown/PNG files.

**Try it right now: <https://finkar911.github.io/DiagramForge/>** — no install, runs in the
browser.

![DiagramForge screenshot](docs/hero.png)

## Why it exists

Most diagram tools force a choice: either a closed canvas where blocks are just shapes,
or a heavy framework. DiagramForge is a different trade: a small vanilla-JS app where a
block is a **custom type** with a shape, colours and a list of **typed attributes**
(text, images, single/multi lists, lists with pictures, recipe rows, fully custom column
lists). That makes the diagram machine-readable enough for an agent to render, validate
and edit, while still being a comfortable visual editor for a human.

It was built for game designers and content engineers who describe recipes, crafting
trees, quest flows and factory chains — structures that need more than a title.

## Features

### Languages

The UI ships in English and Russian with a switch in the top bar (`ENG` / `RU`). English is
the default; the choice is remembered in `localStorage`. Only the chrome is translated —
block titles, descriptions, field values, custom type names and option labels stay exactly
as you typed them, in either language.

- Translation runs over rendered text nodes and `title` / `placeholder` / `aria-label`
  attributes, and a `MutationObserver` covers dynamically created dialogs.
- Subtrees marked `data-i18n-skip` are never touched; that is how user data is protected.
- Strings built at runtime (`Добавлено: ${label}`) are matched by a placeholder-aware
  dictionary entry, so one line covers every value.
- To add a language, copy `js/i18n-en.js` and register it in `js/i18n.js`.

### Canvas

- Infinite grid canvas that grows with the diagram; wheel to scroll, `Ctrl` + wheel to
  zoom, middle mouse or `Space` + drag to pan, "Fit" to frame everything.
- Drag blocks with snapping to the grid and to the edges/centres of others, resize with
  8 handles, rotate with the handle above the block (`Shift` snaps to 15°).
- Multi-select with a marquee, `Shift`/`Ctrl` click, arrow-key nudging, duplicate,
  undo/redo history.
- Weighted bezier connections: drag from any side anchor of a block to another block.
  Unlimited incoming and outgoing edges, arrow direction (forward/backward/both/none)
  and a label per edge.
- Auto-save every change (~1 s debounce) plus a 10-second background tick, and an
  immediate write on tab close/hide. The status bar shows the last save time and turns red
  if the browser refuses to store the draft.

### Blocks

- Nine built-in flowchart shapes: process, decision, terminator, subroutine, data,
  display, loop, connector, comment.
- **Custom block types**: name shown in the palette, any built-in shape, fill and border
  colour, default size. Edit or delete them from the palette.
- Collapsible palette sections, nine hotkeys (`1`–`9`), drag-and-drop or click to add.

### Typed attributes (the interesting part)

Every custom type (and any built-in shape) can declare extra fields in the inspector.
A field's definition is shared by all blocks of that type; its **value** is per block.

| Field kind | Value | Shown on the block as |
| --- | --- | --- |
| `text` | string | `Name: value` line |
| `image` | data URL | picture under the description |
| `list` | one or more option ids | comma-separated names |
| `list-image` | option ids with pictures | small chips with thumbnails |
| `list-image-qty` | option id + quantity | recipe chips `Name × qty` |
| `list-custom` | rows with user-defined columns | one line per row |

`list-custom` is a small table editor on a block: you define columns (text, number,
image), mark each column editable or read-only, give it a default, and rows are filled
from those defaults. Any filled row can be saved as a **row template** and re-added with
one click.

Visibility is per type: a toggle for the title, the description and each field decides
what is drawn on the canvas. Hidden data stays in the file and stays editable.

### Export and import

- **JSON** — the canonical format, version 3 (versions 1 and 2 load too).
- **Markdown** — human-readable tables plus mermaid and the full JSON embedded in a
  `diagram-json` fence, so a `.md` export also imports back losslessly.
- **PNG** — 2× raster of the whole diagram, including images from attribute values.
- Drag a `.json`/`.md` file onto the window to open it.

### Skills for AI agents

The app ships two [OpenCode](https://opencode.ai) skills and a reference document:

```text
skills/diagram-format/SKILL.md   exact meaning of every JSON field
skills/diagram-reader/SKILL.md   how to read a diagram and report it
skills/diagram-schema.md         the same format in Russian, for humans
```

Install them into your project's `.opencode/skills/` and an agent can take an export,
resolve custom types and their attributes, walk the graph with correct edge direction,
respect visibility flags, and report unfilled fields or broken references. The app can
also hand the files out from **Menu → Skills for agents** (copy, download, or one ZIP),
so the skills travel with the tool.

After editing a skill source, regenerate the copy embedded in the app:

```powershell
node skills/build-skills.js
```

## Quick start

```text
git clone <this repo>
cd DiagramForge
start index.html          # Windows
open index.html           # macOS
xdg-open index.html       # Linux
```

Or serve the folder with any static server if your browser restricts `file://` storage:

```powershell
npx serve .
```

The diagram you see on the first run is `example.md` — an order-processing flow with one
custom block type and three typed fields. Load it back any time with **Load** (`.md` and
`.json` both work). `example-custom.json` shows the other attribute kinds and row templates.

`example.md` is the single source for the start diagram: `js/demo-document.js` and
`example.json` are generated from it, so edit the Markdown and regenerate:

```powershell
node tools/build-demo.js
```

## Keyboard shortcuts

| Action | Shortcut |
| --- | --- |
| Add a block | click in the palette, `1`–`9`, double-click empty canvas |
| Select | click, `Shift`/`Ctrl` + click, marquee drag |
| Move | drag, arrow keys (`Shift` = 10 px) |
| Resize | drag a handle on the selected block |
| Rotate | drag the circle above the block (`Shift` = 15°) |
| Connect | drag from a side anchor |
| Delete | `Delete` / `Backspace` |
| Duplicate | `Ctrl` + `D` |
| Undo / redo | `Ctrl` + `Z` / `Ctrl` + `Y` |
| Save JSON | `Ctrl` + `S` |
| Zoom | `Ctrl` + wheel, `Ctrl` + `=`, `Ctrl` + `-`, `Ctrl` + `0` |

## File format (short version)

```json
{
  "version": 3,
  "name": "Order processing",
  "blockTypes": [
    { "id": "ct_payment", "name": "Payment check", "shape": "subroutine",
      "fill": "#fff4e5", "stroke": "#f79009", "w": 210, "h": 118 }
  ],
  "fieldDefs": [
    { "id": "f_owner", "type": "ct_payment", "name": "Owner",
      "kind": "text", "multi": true, "options": [], "attrs": [] }
  ],
  "fieldDisplay": { "ct_payment": { "f_owner": false } },
  "blocks": [
    { "id": "b_1", "type": "ct_payment", "x": 120, "y": 80, "w": 210, "h": 118,
      "angle": 0, "title": "Payment approved?", "description": "Waiting for the bank",
      "fill": "#fff4e5", "stroke": "", "fields": { "f_owner": "Petrov" } }
  ],
  "edges": [
    { "id": "e_1", "from": "b_1", "to": "b_2",
      "fromSide": "e", "toSide": "w", "direction": "forward", "label": "yes" }
  ]
}
```

`blockTypes` are the structures, `fieldDefs` are their characteristics, `blocks[].fields`
holds per-block values, `fieldDisplay` says what is drawn. The full reference is in
[`skills/diagram-format/SKILL.md`](skills/diagram-format/SKILL.md) and
[`skills/diagram-schema.md`](skills/diagram-schema.md) (Russian).

Legacy notes:

- Version 2 files have no `kind` on fields — they load as `text`.
- Version 1 files have no `blockTypes`/`fieldDefs` and load as plain shapes.
- Block coordinates start at `0,0` and stay positive; the canvas grows right and down.

## Project layout

```text
index.html            app shell
styles.css            all styles
js/i18n.js            language switch, DOM translation, persistence
js/i18n-en.js         English dictionary (Russian source strings are the keys)
js/shapes.js          shape geometry + palette definition
js/state.js           document model, field kinds, history, autosave
js/render.js          canvas rendering (SVG shapes, ports, edges)
js/interact.js        pointer handling, drag/resize/rotate/connect/pan/zoom
js/export.js          JSON, Markdown, PNG export and file loading
js/main.js            palette, inspector, dialogs, chrome
js/demo-document.js   generated copy of example.md, used as the start diagram
js/skills-embedded.js generated copy of skills/ for the in-app download
skills/               agent skills + format reference + generator
tools/build-demo.js   regenerates demo-document.js and example.json from example.md
docs/hero.png         screenshot for this README
example.md            start diagram: order processing, custom type, typed fields
example.json          the same diagram as plain JSON
example-custom.json   custom types, all attribute kinds, templates
```

No dependencies, no bundler, no framework. Plain ES2019 JavaScript and the DOM.

## Browser support

Current Chrome, Edge, Firefox and Safari. `localStorage` autosave needs an origin that
allows storage: opening the file directly works in most browsers, and serving the folder
over HTTP always works. The editor degrades gracefully — it warns in the status bar when
it cannot persist the draft.

## Roadmap

- Edge routing improvements (orthogonal mode, manual waypoints).
- Grouping/frames and multi-page diagrams.
- Optional grid/port snapping toggles and a dark theme.
- More field kinds (date, boolean) and a shared attribute library across diagrams.

## Credits

Built as a small, focused tool rather than a platform. Icons are inline SVG, typography
is the system UI font, and the whole UI is in Russian with English identifiers in the
data format.

## License

MIT — see [LICENSE](LICENSE). Use it, fork it, ship it.

---

Русская документация: [README.ru.md](README.ru.md).
