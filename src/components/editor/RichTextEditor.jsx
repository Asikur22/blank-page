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
    shouldRerenderOnTransaction: true,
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
