# History, Undo & Page Versions — Design

**Date:** 2026-08-09  
**Status:** Implemented (v0.4.0)  
**Approach:** A — TipTap history + store snapshots (hybrid)

## Editor undo
- TipTap `undoRedo`: depth 100, `newGroupDelay` 500ms
- Toolbar undo/redo unchanged

## Mode-switch undo
- Switching rich-text ↔ Markdown pushes a session checkpoint
- If TipTap/browser undo is empty and switch is still pending (no edits yet), ⌘Z restores prior mode + content
- Not persisted across reloads

## Hybrid snapshots (persisted, max 20/page)
- **Manual:** ⋯ → Save version
- **Auto:** after image insert, large edit (~500+ chars), ~2 min idle, and before mode switch
- **Restore:** ⋯ → Versions list
- Restoring first snapshots current content as “Before restore”
