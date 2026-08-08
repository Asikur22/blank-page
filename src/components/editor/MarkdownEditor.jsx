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
    const md = htmlToMarkdown(html)
    if (!md) return // empty conversion — allow default paste
    e.preventDefault()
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
