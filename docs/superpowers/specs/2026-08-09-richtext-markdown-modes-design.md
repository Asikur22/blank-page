# Rich-text & Markdown Editor Modes — Design Spec

**Date:** 2026-08-09  
**Status:** Approved for planning  
**App:** Blank Page (React + Vite + Zustand)

## Goal

Add a real WYSIWYG rich-text editor and a Markdown source mode that share one canonical Markdown document per page. Users switch modes from the existing ⋯ options menu. In rich-text mode, formatting uses a fixed block toolbar and/or a bubble inline toolbar, each independently toggleable from the same menu.

## Decisions (locked)

| Topic | Choice |
|--------|--------|
| Editor pair | WYSIWYG rich-text **and** Markdown source |
| Canonical storage | **Markdown string** per page (`content`) |
| Syntax scope | CommonMark basics + GFM extras (tables, task lists, autolinks) |
| Toolbars | Fixed (block) + Bubble (inline); independent enable/disable |
| Mode preference | App-wide, persisted |
| Stack | TipTap (ProseMirror) + Markdown serialize/parse |

## Architecture

### Source of truth

- Each page keeps a single `content` field: a Markdown string (same shape as today’s plain text).
- No HTML or TipTap JSON is persisted.
- Existing pages remain valid (plain text is valid Markdown); no migration script.

### Persisted UI prefs (`blank-page-storage`)

| Key | Type | Default | Meaning |
|-----|------|---------|---------|
| `editorMode` | `'richtext' \| 'markdown'` | `'richtext'` | Active editor surface |
| `showBubbleToolbar` | `boolean` | `true` | Show selection bubble in rich-text |
| `showFixedToolbar` | `boolean` | `true` | Show fixed block toolbar in rich-text |

Store actions: `setEditorMode` / `toggleEditorMode`, `toggleBubbleToolbar`, `toggleFixedToolbar`.

### Runtime flow

```
┌─────────────────┐     serialize      ┌──────────────────┐
│ TipTap document │ ─────────────────► │ page.content MD  │
└─────────────────┘ ◄───────────────── └──────────────────┘
        ▲                parse                  │
        │                                       │
   Rich-text mode                         Markdown mode
                                        (edit string directly)
```

- **Rich-text:** TipTap edits the doc; on update, serialize to Markdown and `updatePage`.
- **Markdown:** monospace source editor bound to `content`; on change, `updatePage` with the string.
- **Mode switch:** flush the active editor into the store, then mount the other editor from `content`. No separate “convert” job if both always read/write Markdown.

## Markdown / GFM support

### Supported

- Headings (`#`–`######`)
- Bold, italic, strikethrough
- Inline code and fenced code blocks
- Blockquotes
- Ordered and unordered lists
- Horizontal rules
- Links (including GFM autolinks)
- Tables (GFM)
- Task lists (`- [ ]` / `- [x]`)

### Explicitly out of scope (this feature)

- Image upload / embed UI
- Per-page editor mode
- Collaborative editing
- Renaming `.txt` export to `.md` (optional follow-up)
- Full HTML fidelity beyond best-effort Markdown round-trip

## UI

### ⋯ menu additions (near existing toggles)

1. **Markdown mode** when `editorMode === 'richtext'`; **Rich-text mode** when `editorMode === 'markdown'`.
2. **Enable Bubble** / **Disable Bubble** (label reflects next action or current state consistently with existing counter toggle pattern: e.g. “Enable Bubble” when off, “Disable Bubble” when on).
3. **Enable Fixed** / **Disable Fixed** (same pattern).
4. Existing items unchanged: word counter, fullscreen, width, exports.

Bubble/Fixed menu items remain available in Markdown mode (prefs still update) but toolbars only render in rich-text mode.

### Rich-text chrome

- **Fixed toolbar** (if `showFixedToolbar`): block actions — headings, bullet/numbered/task lists, blockquote, code block, insert table. Placed above the editor; visual language matches current zinc light/dark chrome (minimal, not card-heavy).
- **Bubble toolbar** (if `showBubbleToolbar`): inline actions — bold, italic, strike, inline code, link. Appears on non-empty text selection.
- Both hidden when `editorMode === 'markdown'`.
- Cmd/Ctrl+B, Cmd/Ctrl+I (and TipTap defaults where reasonable) work even if both toolbars are disabled.

### Markdown mode chrome

- Same page shell and width constraints.
- Monospace (or near-monospace) source editor; auto-resize behavior consistent with today’s textarea.
- No WYSIWYG toolbars.

## Paste behavior

| Mode | Behavior |
|------|----------|
| Rich-text | TipTap paste pipeline; HTML/plain → nodes → serialized Markdown on save |
| Markdown | If clipboard provides HTML (e.g. from Docs/web), convert to Markdown on paste; plain text pastes unchanged |

## Copy, export, word count, title

- **Copy** and **Export `.txt`** use the Markdown `content` string.
- **JPG/PDF** continue to capture `#main-content` (rendered rich-text or visible Markdown source, whichever is on screen).
- **Word count:** count words from Markdown with common markers stripped so counts stay close to “readable words” in both modes.
- **Title extraction:** still from the first line of `content`; strip a leading ATX heading marker (`#`–`######` + space) before truncating to 30 chars when auto-titling.

## Components & files

| Path | Role |
|------|------|
| `src/store/useStore.js` | Prefs + toggles |
| `src/components/Layout.jsx` | Menu items |
| `src/components/Editor.jsx` | Mode switch / shared empty state |
| `src/components/editor/RichTextEditor.jsx` | TipTap instance, MD in/out |
| `src/components/editor/MarkdownEditor.jsx` | Source editor + HTML→MD paste |
| `src/components/editor/FixedToolbar.jsx` | Block toolbar |
| `src/components/editor/BubbleToolbar.jsx` | Inline bubble |
| `src/lib/markdown.js` | Shared Markdown helpers (strip for word count, HTML→MD paste) as needed |

### Dependencies (implementation will pin versions)

- `@tiptap/react`, `@tiptap/pm`, starter-kit and extensions for link, underline/strike as needed, table, task-list, placeholder
- Markdown bridge: prefer a maintained TipTap Markdown integration (e.g. `tiptap-markdown`) or `marked` + `turndown` with GFM plugins — exact package chosen in the implementation plan after a quick compatibility check with TipTap v2/v3.

## Edge cases

- Empty page → empty TipTap doc / empty string; placeholder “Start writing…”.
- Mode switch mid-edit → flush then remount; no content loss.
- Unknown/complex HTML on paste → best-effort Markdown; do not crash the editor.
- Tables/task lists round-trip within GFM limits; slight formatting normalization on serialize is acceptable.
- Focus: focusing the active editor on page change and after mode switch.

## Testing (manual)

1. Type in rich-text with headings, lists, task list, table, link → switch to Markdown → syntax looks correct.
2. Edit Markdown → switch to rich-text → formatting renders correctly.
3. Toggle Bubble/Fixed independently; verify visibility only in rich-text.
4. Menu label flips between “Markdown mode” and “Rich-text mode”.
5. Paste HTML from a web page into Markdown mode → Markdown syntax inserted.
6. Paste into rich-text → formatted nodes; stored content is Markdown after save.
7. Reload app → mode and toolbar prefs persist; page content intact.
8. Copy / export `.txt` contain Markdown source.
9. Auto-title from `# Heading` uses `Heading` (without hashes).
10. Word count ignores `**` / `#` noise reasonably.

## Success criteria

- Users can write with WYSIWYG or Markdown and switch without losing content.
- Markdown is always what is stored and exported as text.
- GFM tables and task lists work in both modes.
- Distraction-free default preserved: toolbars are optional via ⋯ menu; default both on for discoverability.

