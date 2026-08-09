import { useEffect, useRef } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import { useStore } from '../../store/useStore'
import { editorExtensions } from './extensions'
import { titleFromMarkdown } from '../../lib/markdown'
import { LARGE_EDIT_CHARS, SNAPSHOT_IDLE_MS } from '../../lib/pageHistory'
import FixedToolbar from './FixedToolbar'
import BubbleToolbar from './BubbleToolbar'

export default function RichTextEditor({ pageId, content, isCustomTitle }) {
  const updatePage = useStore((s) => s.updatePage)
  const savePageSnapshot = useStore((s) => s.savePageSnapshot)
  const showFixedToolbar = useStore((s) => s.showFixedToolbar)
  const showBubbleToolbar = useStore((s) => s.showBubbleToolbar)
  const hideSidebarIfFullWidth = useStore((s) => s.hideSidebarIfFullWidth)
  const externalContentVersion = useStore((s) => s.externalContentVersion)
  const isCustomTitleRef = useRef(isCustomTitle)
  const pageIdRef = useRef(pageId)
  const applyingExternalContent = useRef(false)
  const lastMarkdownRef = useRef(content || '')
  const idleTimerRef = useRef(null)
  isCustomTitleRef.current = isCustomTitle
  pageIdRef.current = pageId

  const editor = useEditor({
    extensions: editorExtensions,
    content: content || '',
    contentType: 'markdown',
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class:
          'prose-editor w-full min-h-[60vh] text-lg leading-relaxed text-zinc-800 dark:text-zinc-200 focus:outline-none',
      },
    },
  })

  useEffect(() => {
    if (!editor) return

    const persistMarkdown = () => {
      if (applyingExternalContent.current) return
      const markdown = editor.getMarkdown()
      const id = pageIdRef.current
      const page = useStore.getState().pages.find((p) => p.id === id)
      if (page?.content === markdown) return

      const prev = lastMarkdownRef.current
      const delta = Math.abs(markdown.length - prev.length)
      lastMarkdownRef.current = markdown

      const updates = { content: markdown }
      if (!isCustomTitleRef.current) {
        updates.title = titleFromMarkdown(markdown)
      }
      updatePage(id, updates)

      if (delta >= LARGE_EDIT_CHARS) {
        savePageSnapshot(id, { source: 'auto', label: 'After large edit' })
      }

      if (idleTimerRef.current) clearTimeout(idleTimerRef.current)
      idleTimerRef.current = setTimeout(() => {
        const current = useStore.getState().pages.find((p) => p.id === id)
        if (!current) return
        savePageSnapshot(id, { source: 'auto', label: 'Auto save' })
      }, SNAPSHOT_IDLE_MS)
    }

    editor.on('update', persistMarkdown)
    return () => {
      editor.off('update', persistMarkdown)
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current)
    }
  }, [editor, updatePage, savePageSnapshot])

  useEffect(() => {
    if (!editor) return
    const onFocus = () => {
      hideSidebarIfFullWidth()
    }
    editor.on('focus', onFocus)
    return () => {
      editor.off('focus', onFocus)
    }
  }, [editor, hideSidebarIfFullWidth])

  useEffect(() => {
    if (!editor) return
    const current = editor.getMarkdown()
    const next = content || ''
    if (next === current) return
    applyingExternalContent.current = true
    lastMarkdownRef.current = next
    editor.commands.setContent(next, { contentType: 'markdown' })
    queueMicrotask(() => {
      applyingExternalContent.current = false
    })
  }, [pageId, editor, externalContentVersion]) // eslint-disable-line react-hooks/exhaustive-deps -- external restores + page change

  useEffect(() => {
    lastMarkdownRef.current = content || ''
  }, [pageId]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!editor) return
    const frame = requestAnimationFrame(() => {
      editor.commands.focus('end')
    })
    return () => cancelAnimationFrame(frame)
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
