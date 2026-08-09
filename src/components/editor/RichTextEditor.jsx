import { useEffect, useRef } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import { useStore } from '../../store/useStore'
import { editorExtensions } from './extensions'
import { titleFromMarkdown } from '../../lib/markdown'
import FixedToolbar from './FixedToolbar'
import BubbleToolbar from './BubbleToolbar'

export default function RichTextEditor({ pageId, content, isCustomTitle }) {
  const updatePage = useStore((s) => s.updatePage)
  const showFixedToolbar = useStore((s) => s.showFixedToolbar)
  const showBubbleToolbar = useStore((s) => s.showBubbleToolbar)
  const hideSidebarIfFullWidth = useStore((s) => s.hideSidebarIfFullWidth)
  const isCustomTitleRef = useRef(isCustomTitle)
  const pageIdRef = useRef(pageId)
  const applyingExternalContent = useRef(false)
  isCustomTitleRef.current = isCustomTitle
  pageIdRef.current = pageId

  // Keep useEditor options stable — a new onUpdate each render reconfigures TipTap and can loop.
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

      const updates = { content: markdown }
      if (!isCustomTitleRef.current) {
        updates.title = titleFromMarkdown(markdown)
      }
      updatePage(id, updates)
    }

    editor.on('update', persistMarkdown)
    return () => {
      editor.off('update', persistMarkdown)
    }
  }, [editor, updatePage])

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
    editor.commands.setContent(next, { contentType: 'markdown' })
    // Allow the setContent transaction to finish before persisting again.
    queueMicrotask(() => {
      applyingExternalContent.current = false
    })
  }, [pageId, editor]) // eslint-disable-line react-hooks/exhaustive-deps -- reload on page change only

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
