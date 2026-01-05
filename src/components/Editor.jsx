
import { useEffect, useRef } from 'react'
import { useStore } from '../store/useStore'

export default function Editor() {
  const { pages, activePageId, updatePage, addPage } = useStore()
  const textareaRef = useRef(null)

  // Find active page content
  const activePage = pages.find((p) => p.id === activePageId)

  // Handle content change
  const handleChange = (e) => {
    if (!activePageId) return
    const newContent = e.target.value
    
    // Naive title extraction: first line
    const firstLine = newContent.split('\n')[0].substring(0, 30)
    const title = firstLine || 'Untitled Page'

    const updates = { content: newContent }
    if (!activePage.isCustomTitle) {
      updates.title = title
    }

    updatePage(activePageId, updates)
  }

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
      textareaRef.current.style.height = textareaRef.current.scrollHeight + 'px'
    }
  }, [activePage?.content]) // Re-run when content changes

  // Focus on mount if page exists
  useEffect(() => {
    if (activePageId && textareaRef.current) {
        textareaRef.current.focus()
    }
  }, [activePageId])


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

  return (
    <textarea
      ref={textareaRef}
      value={activePage.content}
      onChange={handleChange}
      placeholder="Start writing..."
      className="w-full resize-none border-none bg-transparent p-0 text-lg leading-relaxed text-zinc-800 placeholder:text-zinc-300 focus:outline-none focus:ring-0 dark:text-zinc-200 dark:placeholder:text-zinc-700 min-h-[60vh]"
      spellCheck={false}
    />
  )
}
