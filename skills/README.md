# DiagramForge — skills for agents

Two OpenCode skills plus a human-readable format reference, shipped with the editor.
Install them into your project's `.opencode/skills/`:

```text
.opencode/skills/diagram-format/SKILL.md   how to read and write the export format
.opencode/skills/diagram-reader/SKILL.md   how to analyse a diagram and report it
skills/diagram-schema.md                   Russian reference, for people
```

`diagram-schema.md` is not a skill; keep it next to your diagrams or in a docs folder.

After installing, an agent can take a `*.json` or `*.md` exported from the editor and:

- resolve custom block types (the structures) and their typed extra fields;
- read text, images, single/multi lists, lists with pictures, recipe rows and custom
  column lists with defaults, read-only columns and saved row templates;
- honour `fieldDisplay` when reporting what is actually visible on a block;
- walk the graph, honouring edge direction and side anchors;
- report unfilled fields and broken references instead of guessing.

The same files are embedded in the app (`js/skills-embedded.js`), so the editor can hand
them out without a server. After editing `skills/diagram-format/SKILL.md`,
`skills/diagram-reader/SKILL.md` or `skills/diagram-schema.md`, regenerate that copy:

```powershell
node skills/build-skills.js
```
