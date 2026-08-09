import { useEffect, useRef } from 'react'
import { useStore } from '../../store/useStore'
import { htmlToMarkdown, titleFromMarkdown } from '../../lib/markdown'
import {
  compressImageFileToDataUrl,
  imageFilesFromDataTransfer,
  markdownImageSnippet,
} from '../../lib/imageCompress'

export default function MarkdownEditor({ pageId, content, isCustomTitle }) {
  const updatePage = useStore((s) => s.updatePage)
  const hideSidebarIfFullWidth = useStore((s) => s.hideSidebarIfFullWidth)
  const textareaRef = useRef(null)

  const persist = (newContent) => {
    const updates = { content: newContent }
    if (!isCustomTitle) {
      updates.title = titleFromMarkdown(newContent)
    }
    updatePage(pageId, updates)
  }

  const insertAtCursor = (snippet) => {
    const el = textareaRef.current
    const start = el?.selectionStart ?? content.length
    const end = el?.selectionEnd ?? content.length
    const before = content.slice(0, start)
    const after = content.slice(end)
    const needsLead = before.length > 0 && !/\n\n$/.test(before)
    const needsTrail = after.length > 0 && !/^\n\n/.test(after)
    const block =
      (needsLead ? '\n\n' : '') + snippet + (needsTrail ? '\n\n' : '')
    const next = before + block + after
    persist(next)
    requestAnimationFrame(() => {
      if (!el) return
      const pos = before.length + block.length
      el.selectionStart = el.selectionEnd = pos
      el.focus()
    })
  }

  const handleChange = (e) => {
    persist(e.target.value)
  }

  const handlePaste = (e) => {
    const files = imageFilesFromDataTransfer(e.clipboardData)
    if (files.length) {
      e.preventDefault()
      void (async () => {
        const parts = []
        for (const file of files) {
          try {
            const src = await compressImageFileToDataUrl(file)
            const alt = (file.name || 'image').replace(/\.[^.]+$/, '')
            parts.push(markdownImageSnippet(src, alt))
          } catch (err) {
            console.error('Image insert failed', err)
          }
        }
        if (parts.length) insertAtCursor(parts.join('\n\n'))
      })()
      return
    }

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
      onFocus={hideSidebarIfFullWidth}
      placeholder="Start writing..."
      spellCheck={false}
      className="w-full resize-none border-none bg-transparent p-0 font-mono text-base leading-relaxed text-zinc-800 placeholder:text-zinc-300 focus:outline-none focus:ring-0 dark:text-zinc-200 dark:placeholder:text-zinc-700 min-h-[60vh]"
    />
  )
}
