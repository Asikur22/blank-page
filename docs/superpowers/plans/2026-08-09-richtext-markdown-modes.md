# Rich-text & Markdown Editor Modes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add TipTap WYSIWYG rich-text and Markdown source modes that share one persisted Markdown `content` string per page, with ⋯-menu mode switching and independent bubble/fixed toolbar toggles.

**Architecture:** Markdown is the sole source of truth in Zustand. Rich-text mode uses TipTap + official `@tiptap/markdown` (`getMarkdown()` / `contentType: 'markdown'`). Markdown mode edits the string directly and converts pasted HTML via Turndown+GFM. App-wide prefs (`editorMode`, `showBubbleToolbar`, `showFixedToolbar`) persist in `blank-page-storage`.

**Tech Stack:** React 19, Vite 7, Zustand, TipTap 3.29.x (`@tiptap/react`, `@tiptap/starter-kit`, `@tiptap/markdown`, table/task/link/placeholder extensions), `turndown` + `turndown-plugin-gfm`, Vitest for pure helpers, Lucide icons, Tailwind v4.

**Spec:** `docs/superpowers/specs/2026-08-09-richtext-markdown-modes-design.md`

## Global Constraints

- Canonical page storage remains Markdown string `content` — never persist HTML or TipTap JSON.
- `editorMode` is app-wide (`'richtext' | 'markdown'`), default `'richtext'`.
- Toolbar prefs default both `true`; toolbars render only in rich-text mode.
- GFM scope: headings, bold/italic/strike, code, blockquote, lists, HR, links/autolinks, tables, task lists — no image upload UI.
- Match existing zinc light/dark UI; keep distraction-free layout.
- On any code change, bump `package.json` version: this is a feature → set to **`0.1.0`** once in the final wiring task (from `0.0.0`).
- Prefer official `@tiptap/markdown` over community `tiptap-markdown`.

---

## File structure

| File | Responsibility |
|------|----------------|
| `src/lib/markdown.js` | `stripMarkdownForCount`, `countWordsFromMarkdown`, `titleFromMarkdown`, `htmlToMarkdown` |
| `src/lib/markdown.test.js` | Vitest unit tests for helpers |
| `vite.config.js` | Enable Vitest `test` config |
| `package.json` | Deps, `test` script, version `0.1.0` |
| `src/store/useStore.js` | Editor prefs + toggles |
| `src/components/editor/extensions.js` | Shared TipTap extension list factory |
| `src/components/editor/RichTextEditor.jsx` | TipTap editor; MD in/out |
| `src/components/editor/FixedToolbar.jsx` | Block formatting bar |
| `src/components/editor/BubbleToolbar.jsx` | Selection bubble (bold/italic/strike/code/link) |
| `src/components/editor/MarkdownEditor.jsx` | Source textarea + HTML paste |
| `src/components/Editor.jsx` | Mode switch + empty state + title updates |
| `src/components/Layout.jsx` | Menu items + word count helper |
| `src/index.css` | TipTap / ProseMirror minimal styles |

---

### Task 1: Markdown helpers + Vitest

**Files:**
- Create: `src/lib/markdown.js`
- Create: `src/lib/markdown.test.js`
- Modify: `vite.config.js`
- Modify: `package.json` (add vitest, turndown, turndown-plugin-gfm, test script)

**Interfaces:**
- Produces:
  - `stripMarkdownForCount(markdown: string): string`
  - `countWordsFromMarkdown(markdown: string): number`
  - `titleFromMarkdown(markdown: string, maxLen?: number): string` — default maxLen `30`
  - `htmlToMarkdown(html: string): string`

- [ ] **Step 1: Install test + HTML→MD deps**

```bash
npm install turndown turndown-plugin-gfm
npm install -D vitest jsdom
```

- [ ] **Step 2: Add Vitest config and script**

In `vite.config.js`, export test config (use `jsdom` so Zustand `persist` can touch `localStorage` in later store tests):

```js
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
  },
})
```

In `package.json` scripts add: `"test": "vitest run"`.

- [ ] **Step 3: Write failing tests**

Create `src/lib/markdown.test.js`:

```js
import { describe, it, expect } from 'vitest'
import {
  countWordsFromMarkdown,
  titleFromMarkdown,
  htmlToMarkdown,
} from './markdown.js'

describe('countWordsFromMarkdown', () => {
  it('ignores emphasis markers', () => {
    expect(countWordsFromMarkdown('hello **world**')).toBe(2)
  })

  it('returns 0 for empty', () => {
    expect(countWordsFromMarkdown('')).toBe(0)
    expect(countWordsFromMarkdown('   ')).toBe(0)
  })
})

describe('titleFromMarkdown', () => {
  it('strips ATX heading markers', () => {
    expect(titleFromMarkdown('# Hello World\n\nbody')).toBe('Hello World')
  })

  it('truncates to 30 chars', () => {
    const long = '# ' + 'a'.repeat(40)
    expect(titleFromMarkdown(long).length).toBe(30)
  })

  it('uses Untitled Page when empty', () => {
    expect(titleFromMarkdown('')).toBe('Untitled Page')
  })
})

describe('htmlToMarkdown', () => {
  it('converts bold and headings', () => {
    const md = htmlToMarkdown('<h1>Title</h1><p>Hello <strong>world</strong></p>')
    expect(md).toMatch(/Title/)
    expect(md).toMatch(/\*\*world\*\*/)
  })

  it('converts lists', () => {
    const md = htmlToMarkdown('<ul><li>one</li><li>two</li></ul>')
    expect(md).toMatch(/one/)
    expect(md).toMatch(/two/)
  })
})
```

- [ ] **Step 4: Run tests — expect FAIL**

```bash
npm test
```

Expected: FAIL (module or exports missing).

- [ ] **Step 5: Implement `src/lib/markdown.js`**

```js
import TurndownService from 'turndown'
import { gfm } from 'turndown-plugin-gfm'

const turndown = new TurndownService({
  headingStyle: 'atx',
  codeBlockStyle: 'fenced',
  bulletListMarker: '-',
})
turndown.use(gfm)

export function htmlToMarkdown(html) {
  if (!html || !html.trim()) return ''
  try {
    return turndown.turndown(html).trim()
  } catch {
    return ''
  }
}

export function stripMarkdownForCount(markdown) {
  if (!markdown) return ''
  return markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]+`/g, ' ')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*+]\s+\[[ xX]\]\s+/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_~>`|#]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function countWordsFromMarkdown(markdown) {
  const plain = stripMarkdownForCount(markdown)
  if (!plain) return 0
  return plain.split(/\s+/).filter((w) => w.length > 0).length
}

export function titleFromMarkdown(markdown, maxLen = 30) {
  const firstLine = (markdown || '').split('\n')[0] || ''
  const withoutHeading = firstLine.replace(/^#{1,6}\s+/, '').trim()
  if (!withoutHeading) return 'Untitled Page'
  return withoutHeading.substring(0, maxLen)
}
```

- [ ] **Step 6: Run tests — expect PASS**

```bash
npm test
```

Expected: all PASS.

- [ ] **Step 7: Commit**

```bash
git add package.json package-lock.json vite.config.js src/lib/markdown.js src/lib/markdown.test.js
git commit -m "feat: add markdown helpers and vitest"
```

---

### Task 2: Store editor mode and toolbar prefs

**Files:**
- Modify: `src/store/useStore.js`
- Create: `src/store/useStore.editorPrefs.test.js`

**Interfaces:**
- Consumes: existing Zustand `persist` store
- Produces:
  - State: `editorMode: 'richtext' | 'markdown'` (default `'richtext'`)
  - State: `showBubbleToolbar: boolean` (default `true`)
  - State: `showFixedToolbar: boolean` (default `true`)
  - `toggleEditorMode(): void` — flips richtext ↔ markdown
  - `setEditorMode(mode: 'richtext' | 'markdown'): void`
  - `toggleBubbleToolbar(): void`
  - `toggleFixedToolbar(): void`

- [ ] **Step 1: Write failing store tests**

```js
import { beforeEach, describe, expect, it } from 'vitest'
import { useStore } from './useStore.js'

describe('editor prefs', () => {
  beforeEach(() => {
    useStore.setState({
      editorMode: 'richtext',
      showBubbleToolbar: true,
      showFixedToolbar: true,
    })
  })

  it('toggles editor mode', () => {
    useStore.getState().toggleEditorMode()
    expect(useStore.getState().editorMode).toBe('markdown')
    useStore.getState().toggleEditorMode()
    expect(useStore.getState().editorMode).toBe('richtext')
  })

  it('toggles bubble and fixed toolbars', () => {
    useStore.getState().toggleBubbleToolbar()
    expect(useStore.getState().showBubbleToolbar).toBe(false)
    useStore.getState().toggleFixedToolbar()
    expect(useStore.getState().showFixedToolbar).toBe(false)
  })

  it('setEditorMode sets explicit mode', () => {
    useStore.getState().setEditorMode('markdown')
    expect(useStore.getState().editorMode).toBe('markdown')
  })
})
```

- [ ] **Step 2: Run test — expect FAIL**

```bash
npm test -- src/store/useStore.editorPrefs.test.js
```

Expected: FAIL (undefined actions/state).

- [ ] **Step 3: Extend `useStore.js`**

Inside the persist store object (alongside `showCounter` / `pageWidth`), add:

```js
editorMode: 'richtext',
showBubbleToolbar: true,
showFixedToolbar: true,

toggleEditorMode: () =>
  set((state) => ({
    editorMode: state.editorMode === 'richtext' ? 'markdown' : 'richtext',
  })),
setEditorMode: (mode) => set({ editorMode: mode }),
toggleBubbleToolbar: () =>
  set((state) => ({ showBubbleToolbar: !state.showBubbleToolbar })),
toggleFixedToolbar: () =>
  set((state) => ({ showFixedToolbar: !state.showFixedToolbar })),
```

- [ ] **Step 4: Run tests — expect PASS**

```bash
npm test
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/store/useStore.js src/store/useStore.editorPrefs.test.js
git commit -m "feat: persist editor mode and toolbar prefs"
```

---

### Task 3: TipTap extensions + RichTextEditor (no toolbars yet)

**Files:**
- Create: `src/components/editor/extensions.js`
- Create: `src/components/editor/RichTextEditor.jsx`
- Modify: `package.json` (TipTap packages)

**Interfaces:**
- Consumes: `titleFromMarkdown` from `src/lib/markdown.js`; `updatePage` from store
- Produces:
  - `createEditorExtensions(): Extension[]`
  - `<RichTextEditor />` — reads `activePageId` / page `content` from store; on update writes Markdown via `editor.getMarkdown()`

- [ ] **Step 1: Install TipTap packages**

```bash
npm install @tiptap/react @tiptap/pm @tiptap/starter-kit @tiptap/markdown \
  @tiptap/extension-link @tiptap/extension-placeholder \
  @tiptap/extension-table @tiptap/extension-table-row \
  @tiptap/extension-table-cell @tiptap/extension-table-header \
  @tiptap/extension-task-list @tiptap/extension-task-item
```

Pin to the resolved 3.x versions npm installs (expect ~3.29.x).

- [ ] **Step 2: Create `src/components/editor/extensions.js`**

```js
import StarterKit from '@tiptap/starter-kit'
import { Markdown } from '@tiptap/markdown'
import Link from '@tiptap/extension-link'
import Placeholder from '@tiptap/extension-placeholder'
import { Table } from '@tiptap/extension-table'
import TableRow from '@tiptap/extension-table-row'
import TableCell from '@tiptap/extension-table-cell'
import TableHeader from '@tiptap/extension-table-header'
import TaskList from '@tiptap/extension-task-list'
import TaskItem from '@tiptap/extension-task-item'

export function createEditorExtensions() {
  return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3, 4, 5, 6] },
    }),
    Markdown,
    Link.configure({
      openOnClick: false,
      autolink: true,
      defaultProtocol: 'https',
    }),
    Placeholder.configure({
      placeholder: 'Start writing...',
    }),
    Table.configure({ resizable: false }),
    TableRow,
    TableHeader,
    TableCell,
    TaskList,
    TaskItem.configure({ nested: true }),
  ]
}
```

- [ ] **Step 3: Create `RichTextEditor.jsx`**

```jsx
import { useEffect } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import { useStore } from '../../store/useStore'
import { createEditorExtensions } from './extensions'
import { titleFromMarkdown } from '../../lib/markdown'
import FixedToolbar from './FixedToolbar'
import BubbleToolbar from './BubbleToolbar'

export default function RichTextEditor({ pageId, content, isCustomTitle }) {
  const updatePage = useStore((s) => s.updatePage)
  const showFixedToolbar = useStore((s) => s.showFixedToolbar)
  const showBubbleToolbar = useStore((s) => s.showBubbleToolbar)

  const editor = useEditor({
    extensions: createEditorExtensions(),
    content: content || '',
    contentType: 'markdown',
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class:
          'prose-editor w-full min-h-[60vh] text-lg leading-relaxed text-zinc-800 dark:text-zinc-200 focus:outline-none',
      },
    },
    onUpdate: ({ editor: ed }) => {
      const markdown = ed.getMarkdown()
      const updates = { content: markdown }
      if (!isCustomTitle) {
        updates.title = titleFromMarkdown(markdown)
      }
      updatePage(pageId, updates)
    },
  })

  // When switching pages, load that page's markdown without treating it as a user edit loop
  useEffect(() => {
    if (!editor) return
    const current = editor.getMarkdown()
    if ((content || '') !== current) {
      editor.commands.setContent(content || '', { contentType: 'markdown' })
    }
  }, [pageId]) // eslint-disable-line react-hooks/exhaustive-deps -- intentional: reload on page change only

  useEffect(() => {
    if (editor) editor.commands.focus('end')
  }, [pageId, editor])

  if (!editor) return null

  return (
    <div className="relative">
      {showFixedToolbar && <FixedToolbar editor={editor} />}
      {showBubbleToolbar && <BubbleToolbar editor={editor} />}
      <EditorContent editor={editor} />
    </div>
  )
}
```

Note: `FixedToolbar` / `BubbleToolbar` are created in Task 4. For this task only, either (a) create stub components that return `null`, or (b) comment out those two lines until Task 4 — prefer **stubs that return null** so the file compiles.

Stub `FixedToolbar.jsx` / `BubbleToolbar.jsx`:

```jsx
export default function FixedToolbar() {
  return null
}
```

```jsx
export default function BubbleToolbar() {
  return null
}
```

- [ ] **Step 4: Smoke-check build**

```bash
npm run build
```

Expected: build succeeds (stubs OK). Fix import/extension errors if any.

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json src/components/editor/
git commit -m "feat: add TipTap rich-text editor with markdown IO"
```

---

### Task 4: FixedToolbar and BubbleToolbar

**Files:**
- Modify: `src/components/editor/FixedToolbar.jsx`
- Modify: `src/components/editor/BubbleToolbar.jsx`

**Interfaces:**
- Consumes: TipTap `editor` instance
- Produces: visible toolbars calling `editor.chain().focus()...run()`

- [ ] **Step 1: Implement `FixedToolbar.jsx`**

Use Lucide icons already in the project. Minimal zinc styling:

```jsx
import {
  Heading1, Heading2, List, ListOrdered, ListTodo,
  Quote, Code2, Table,
} from 'lucide-react'
import clsx from 'clsx'

function ToolButton({ onClick, active, title, children }) {
  return (
    <button
      type="button"
      title={title}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={clsx(
        'p-1.5 rounded-md text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:hover:text-zinc-100 dark:hover:bg-zinc-800',
        active && 'bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100'
      )}
    >
      {children}
    </button>
  )
}

export default function FixedToolbar({ editor }) {
  if (!editor) return null

  const insertTable = () => {
    editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
  }

  return (
    <div className="mb-4 flex flex-wrap items-center gap-0.5 border-b border-zinc-200 dark:border-zinc-800 pb-3">
      <ToolButton title="Heading 1" active={editor.isActive('heading', { level: 1 })}
        onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}>
        <Heading1 size={16} />
      </ToolButton>
      <ToolButton title="Heading 2" active={editor.isActive('heading', { level: 2 })}
        onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}>
        <Heading2 size={16} />
      </ToolButton>
      <ToolButton title="Bullet list" active={editor.isActive('bulletList')}
        onClick={() => editor.chain().focus().toggleBulletList().run()}>
        <List size={16} />
      </ToolButton>
      <ToolButton title="Ordered list" active={editor.isActive('orderedList')}
        onClick={() => editor.chain().focus().toggleOrderedList().run()}>
        <ListOrdered size={16} />
      </ToolButton>
      <ToolButton title="Task list" active={editor.isActive('taskList')}
        onClick={() => editor.chain().focus().toggleTaskList().run()}>
        <ListTodo size={16} />
      </ToolButton>
      <ToolButton title="Blockquote" active={editor.isActive('blockquote')}
        onClick={() => editor.chain().focus().toggleBlockquote().run()}>
        <Quote size={16} />
      </ToolButton>
      <ToolButton title="Code block" active={editor.isActive('codeBlock')}
        onClick={() => editor.chain().focus().toggleCodeBlock().run()}>
        <Code2 size={16} />
      </ToolButton>
      <ToolButton title="Insert table" onClick={insertTable}>
        <Table size={16} />
      </ToolButton>
    </div>
  )
}
```

- [ ] **Step 2: Implement `BubbleToolbar.jsx`**

```jsx
import { BubbleMenu } from '@tiptap/react/menus'
import { Bold, Italic, Strikethrough, Code, Link as LinkIcon } from 'lucide-react'
import clsx from 'clsx'

function ToolButton({ onClick, active, title, children }) {
  return (
    <button
      type="button"
      title={title}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={clsx(
        'p-1.5 rounded-md text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:hover:text-zinc-100 dark:hover:bg-zinc-800',
        active && 'bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100'
      )}
    >
      {children}
    </button>
  )
}

export default function BubbleToolbar({ editor }) {
  if (!editor) return null

  const setLink = () => {
    const prev = editor.getAttributes('link').href
    const url = window.prompt('URL', prev || 'https://')
    if (url === null) return
    if (url === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run()
      return
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run()
  }

  return (
    <BubbleMenu
      editor={editor}
      options={{ placement: 'top', offset: 8 }}
      className="flex items-center gap-0.5 rounded-lg border border-zinc-200 bg-white p-1 shadow-lg dark:border-zinc-800 dark:bg-zinc-900"
    >
      <ToolButton title="Bold" active={editor.isActive('bold')}
        onClick={() => editor.chain().focus().toggleBold().run()}>
        <Bold size={16} />
      </ToolButton>
      <ToolButton title="Italic" active={editor.isActive('italic')}
        onClick={() => editor.chain().focus().toggleItalic().run()}>
        <Italic size={16} />
      </ToolButton>
      <ToolButton title="Strikethrough" active={editor.isActive('strike')}
        onClick={() => editor.chain().focus().toggleStrike().run()}>
        <Strikethrough size={16} />
      </ToolButton>
      <ToolButton title="Inline code" active={editor.isActive('code')}
        onClick={() => editor.chain().focus().toggleCode().run()}>
        <Code size={16} />
      </ToolButton>
      <ToolButton title="Link" active={editor.isActive('link')} onClick={setLink}>
        <LinkIcon size={16} />
      </ToolButton>
    </BubbleMenu>
  )
}
```

- [ ] **Step 3: Build check**

```bash
npm run build
```

Expected: PASS. If `BubbleMenu` import path fails, verify `@tiptap/react/menus` export from installed version and adjust.

- [ ] **Step 4: Commit**

```bash
git add src/components/editor/FixedToolbar.jsx src/components/editor/BubbleToolbar.jsx
git commit -m "feat: add fixed and bubble editor toolbars"
```

---

### Task 5: MarkdownEditor with HTML paste conversion

**Files:**
- Create: `src/components/editor/MarkdownEditor.jsx`

**Interfaces:**
- Consumes: `htmlToMarkdown`, `titleFromMarkdown`; store `updatePage`
- Produces: `<MarkdownEditor pageId content isCustomTitle />`

- [ ] **Step 1: Implement MarkdownEditor**

```jsx
import { useEffect, useRef } from 'react'
import { useStore } from '../../store/useStore'
import { htmlToMarkdown, titleFromMarkdown } from '../../lib/markdown'

export default function MarkdownEditor({ pageId, content, isCustomTitle }) {
  const updatePage = useStore((s) => s.updatePage)
  const textareaRef = useRef(null)

  const persist = (newContent) => {
    const updates = { content: newContent }
    if (!isCustomTitle) {
      updates.title = titleFromMarkdown(newContent)
    }
    updatePage(pageId, updates)
  }

  const handleChange = (e) => {
    persist(e.target.value)
  }

  const handlePaste = (e) => {
    const html = e.clipboardData?.getData('text/html')
    if (!html || !html.trim()) return // allow default plain-text paste
    e.preventDefault()
    const md = htmlToMarkdown(html)
    const el = e.target
    const start = el.selectionStart
    const end = el.selectionEnd
    const next = content.slice(0, start) + md + content.slice(end)
    persist(next)
    requestAnimationFrame(() => {
      const pos = start + md.length
      el.selectionStart = el.selectionEnd = pos
    })
  }

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
      textareaRef.current.style.height = textareaRef.current.scrollHeight + 'px'
    }
  }, [content])

  useEffect(() => {
    textareaRef.current?.focus()
  }, [pageId])

  return (
    <textarea
      ref={textareaRef}
      value={content}
      onChange={handleChange}
      onPaste={handlePaste}
      placeholder="Start writing..."
      spellCheck={false}
      className="w-full resize-none border-none bg-transparent p-0 font-mono text-base leading-relaxed text-zinc-800 placeholder:text-zinc-300 focus:outline-none focus:ring-0 dark:text-zinc-200 dark:placeholder:text-zinc-700 min-h-[60vh]"
    />
  )
}
```

- [ ] **Step 2: Build check**

```bash
npm run build
```

Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add src/components/editor/MarkdownEditor.jsx
git commit -m "feat: add markdown source editor with HTML paste"
```

---

### Task 6: Wire Editor.jsx mode switch

**Files:**
- Modify: `src/components/Editor.jsx`

**Interfaces:**
- Consumes: `editorMode` from store; `RichTextEditor`; `MarkdownEditor`
- Produces: mode-switched editor; empty-state unchanged

- [ ] **Step 1: Replace Editor body**

Keep the empty-state UI. When a page exists:

```jsx
import { useStore } from '../store/useStore'
import RichTextEditor from './editor/RichTextEditor'
import MarkdownEditor from './editor/MarkdownEditor'

export default function Editor() {
  const { pages, activePageId, addPage, editorMode } = useStore()
  const activePage = pages.find((p) => p.id === activePageId)

  if (!activePage) {
    return (
      <div className="flex h-[50vh] flex-col items-center justify-center text-zinc-400">
        <p className="mb-4">No page selected</p>
        <button
          onClick={addPage}
          className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900"
        >
          Create a page
        </button>
      </div>
    )
  }

  const shared = {
    pageId: activePage.id,
    content: activePage.content,
    isCustomTitle: activePage.isCustomTitle,
  }

  // key forces remount on mode or page change so content flushes cleanly
  if (editorMode === 'markdown') {
    return <MarkdownEditor key={`md-${activePage.id}`} {...shared} />
  }

  return <RichTextEditor key={`rt-${activePage.id}`} {...shared} />
}
```

- [ ] **Step 2: Manual smoke (dev server)**

```bash
npm run dev
```

Verify: default rich-text typing updates sidebar title; switch not wired yet still OK if store default is richtext.

- [ ] **Step 3: Commit**

```bash
git add src/components/Editor.jsx
git commit -m "feat: switch editor between rich-text and markdown modes"
```

---

### Task 7: Layout ⋯ menu + word count

**Files:**
- Modify: `src/components/Layout.jsx`

**Interfaces:**
- Consumes: `editorMode`, `toggleEditorMode`, `showBubbleToolbar`, `toggleBubbleToolbar`, `showFixedToolbar`, `toggleFixedToolbar`, `countWordsFromMarkdown`

- [ ] **Step 1: Update imports and store destructure**

Add Lucide icons as needed (`FileCode`, `FileText`, or `Pencil` / `Hash` — pick clear ones). Import `countWordsFromMarkdown`.

Replace word count calculation:

```js
const wordCount = countWordsFromMarkdown(activePage?.content || '')
```

Destructure new store fields/actions.

- [ ] **Step 2: Insert menu buttons at top of dropdown** (before counter)

Labels (match counter pattern — describe the action you will take):

```jsx
<button
  onClick={() => {
    toggleEditorMode()
    setShowMoreMenu(false)
  }}
  className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
>
  {/* icon */}
  <span>{editorMode === 'richtext' ? 'Markdown mode' : 'Rich-text mode'}</span>
</button>

<button
  onClick={() => {
    toggleBubbleToolbar()
    setShowMoreMenu(false)
  }}
  className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
>
  <span>{showBubbleToolbar ? 'Disable Bubble' : 'Enable Bubble'}</span>
</button>

<button
  onClick={() => {
    toggleFixedToolbar()
    setShowMoreMenu(false)
  }}
  className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
>
  <span>{showFixedToolbar ? 'Disable Fixed' : 'Enable Fixed'}</span>
</button>
```

Keep existing counter / fullscreen / width / export items below.

- [ ] **Step 3: Manual verify menu labels flip and prefs persist after reload**

- [ ] **Step 4: Commit**

```bash
git add src/components/Layout.jsx
git commit -m "feat: add mode and toolbar toggles to options menu"
```

---

### Task 8: TipTap editor CSS + polish

**Files:**
- Modify: `src/index.css`
- Modify: `package.json` (version → `0.1.0`)

- [ ] **Step 1: Add minimal ProseMirror styles to `index.css`**

```css
@layer components {
  .prose-editor {
    outline: none;
  }

  .prose-editor p {
    margin: 0 0 0.75em;
  }

  .prose-editor h1,
  .prose-editor h2,
  .prose-editor h3,
  .prose-editor h4,
  .prose-editor h5,
  .prose-editor h6 {
    font-weight: 600;
    line-height: 1.25;
    margin: 1em 0 0.5em;
  }

  .prose-editor h1 { font-size: 1.75em; }
  .prose-editor h2 { font-size: 1.4em; }
  .prose-editor h3 { font-size: 1.2em; }

  .prose-editor ul,
  .prose-editor ol {
    padding-left: 1.5em;
    margin: 0 0 0.75em;
  }

  .prose-editor ul { list-style: disc; }
  .prose-editor ol { list-style: decimal; }

  .prose-editor ul[data-type='taskList'] {
    list-style: none;
    padding-left: 0;
  }

  .prose-editor ul[data-type='taskList'] li {
    display: flex;
    align-items: flex-start;
    gap: 0.5em;
  }

  .prose-editor blockquote {
    border-left: 3px solid #d4d4d8;
    padding-left: 1em;
    margin: 0 0 0.75em;
    color: #71717a;
  }

  .dark .prose-editor blockquote {
    border-left-color: #3f3f46;
    color: #a1a1aa;
  }

  .prose-editor pre {
    background: #f4f4f5;
    border-radius: 0.375rem;
    padding: 0.75em 1em;
    margin: 0 0 0.75em;
    overflow-x: auto;
    font-size: 0.9em;
  }

  .dark .prose-editor pre {
    background: #18181b;
  }

  .prose-editor code {
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 0.9em;
  }

  .prose-editor:not(pre) code {
    background: #f4f4f5;
    border-radius: 0.25rem;
    padding: 0.1em 0.35em;
  }

  .dark .prose-editor:not(pre) code {
    background: #27272a;
  }

  .prose-editor table {
    border-collapse: collapse;
    width: 100%;
    margin: 0 0 0.75em;
  }

  .prose-editor th,
  .prose-editor td {
    border: 1px solid #e4e4e7;
    padding: 0.4em 0.6em;
  }

  .dark .prose-editor th,
  .dark .prose-editor td {
    border-color: #3f3f46;
  }

  .prose-editor a {
    color: #2563eb;
    text-decoration: underline;
  }

  .dark .prose-editor a {
    color: #60a5fa;
  }

  .prose-editor p.is-editor-empty:first-child::before {
    color: #d4d4d8;
    content: attr(data-placeholder);
    float: left;
    height: 0;
    pointer-events: none;
  }

  .dark .prose-editor p.is-editor-empty:first-child::before {
    color: #3f3f46;
  }
}
```

- [ ] **Step 2: Bump version in `package.json` to `0.1.0`**

- [ ] **Step 3: Run full verification**

```bash
npm test
npm run build
npm run dev
```

Manual checklist from spec:

1. Rich-text headings/lists/task/table/link → Markdown mode shows correct syntax  
2. Edit Markdown → rich-text renders correctly  
3. Disable Bubble / Disable Fixed independently  
4. Menu label flips Markdown ↔ Rich-text  
5. Paste HTML into Markdown mode → Markdown inserted  
6. Paste into rich-text → formatted; store holds Markdown  
7. Reload → prefs + content persist  
8. Copy / export `.txt` is Markdown  
9. `# Heading` auto-title → `Heading`  
10. Word count ignores `**` / `#` noise  

- [ ] **Step 4: Commit**

```bash
git add src/index.css package.json
git commit -m "feat: style TipTap editor and bump to 0.1.0"
```

---

## Self-review (plan vs spec)

| Spec requirement | Task |
|------------------|------|
| Markdown canonical storage | 3, 5, 6 |
| App-wide persisted mode + toolbar prefs | 2, 7 |
| TipTap WYSIWYG + MD serialize/parse | 3 (`@tiptap/markdown`) |
| GFM tables + task lists | 3 extensions, 4 toolbar |
| Fixed + Bubble toolbars | 4 |
| Enable Bubble / Enable Fixed menu | 7 |
| Mode menu label flip | 7 |
| HTML→MD paste in Markdown mode | 1 (`htmlToMarkdown`), 5 |
| Word count strips markers | 1, 7 |
| Title strips `#` | 1, 3, 5 |
| No image upload / per-page mode | Out of scope — not tasked |
| Version bump for feature | 8 → `0.1.0` |

No TBD placeholders remain; package choice locked to `@tiptap/markdown`.
