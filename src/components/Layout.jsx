
import { Copy, Moon, Sun, Check, BookOpen, MoreHorizontal, Maximize, Minimize, Type, Download, Upload, MoveHorizontal, FileCode, FileText, MessageSquare, PanelTop, ArrowUp, History } from 'lucide-react'
import Sidebar from './Sidebar'
import ExportDialog from './ExportDialog'
import { useStore } from '../store/useStore'
import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import clsx from 'clsx'
import { jsPDF } from 'jspdf'
import { countWordsFromMarkdown } from '../lib/markdown'
import {
  exportMarkdown,
  exportHtml,
  exportPlainText,
  titleFromFilename,
  sanitizeFilename,
  capturePageJpeg,
} from '../lib/fileTransfer'
import { version as appVersion } from '../../package.json'
import { formatSnapshotTime } from '../lib/pageHistory'


export default function Layout({ children }) {
  const {
    isSidebarOpen,
    toggleSidebar,
    activePageId,
    pages,
    showCounter,
    toggleCounter,
    pageWidth,
    setPageWidth,
    editorMode,
    toggleEditorMode,
    showBubbleToolbar,
    toggleBubbleToolbar,
    showFixedToolbar,
    toggleFixedToolbar,
    importPage,
    pageSnapshots,
    savePageSnapshot,
    restorePageSnapshot,
  } = useStore()
  const [copied, setCopied] = useState(false)
  const [showMoreMenu, setShowMoreMenu] = useState(false)
  const [isFullScreen, setIsFullScreen] = useState(false)
  const [isMac, setIsMac] = useState(false)
  const [showExportDialog, setShowExportDialog] = useState(false)
  const [exportBusyId, setExportBusyId] = useState(null)
  const [toast, setToast] = useState(null)
  const [showGoTop, setShowGoTop] = useState(false)
  const importInputRef = useRef(null)
  const toastTimerRef = useRef(null)

  const showToast = useCallback((message) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    setToast(message)
    toastTimerRef.current = setTimeout(() => setToast(null), 2800)
  }, [])

  useEffect(() => {
    setIsMac(/Mac|iPhone|iPod|iPad/.test(navigator.platform) || navigator.userAgent.includes('Mac'))
  }, [])

  useEffect(() => {
    const updateGoTop = () => {
      const doc = document.documentElement
      const longPage = doc.scrollHeight > window.innerHeight * 1.4
      const scrolled = window.scrollY > 360
      setShowGoTop(longPage && scrolled)
    }
    updateGoTop()
    window.addEventListener('scroll', updateGoTop, { passive: true })
    window.addEventListener('resize', updateGoTop)
    const ro = new ResizeObserver(updateGoTop)
    ro.observe(document.documentElement)
    return () => {
      window.removeEventListener('scroll', updateGoTop)
      window.removeEventListener('resize', updateGoTop)
      ro.disconnect()
    }
  }, [activePageId])

  // ⌘⇧M / Ctrl+Shift+M — toggle rich-text ↔ markdown
  // ⌘S / Ctrl+S — save version
  useEffect(() => {
    const onKeyDown = (e) => {
      if (!(e.metaKey || e.ctrlKey)) return
      if (e.shiftKey && e.key.toLowerCase() === 'm') {
        e.preventDefault()
        toggleEditorMode()
        return
      }
      if (!e.shiftKey && e.key.toLowerCase() === 's') {
        e.preventDefault()
        const id = useStore.getState().activePageId
        if (!id) return
        useStore.getState().savePageSnapshot(id, {
          source: 'manual',
          label: 'Saved version',
        })
        showToast('Version saved')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [toggleEditorMode, showToast])

  const activePage = pages.find(p => p.id === activePageId)
  const wordCount = countWordsFromMarkdown(activePage?.content || '')
  const modeShortcutLabel = isMac ? '⌘⇧M' : 'Ctrl+Shift+M'
  const saveVersionShortcutLabel = isMac ? '⌘S' : 'Ctrl+S'
  const pageContent = activePage?.content || ''
  const pageSizeLabel = useMemo(
    () => formatByteSize(new TextEncoder().encode(pageContent).length),
    [pageContent]
  )
  const activeSnapshots = pageSnapshots[activePageId] || []


  const toggleFullScreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen()
      setIsFullScreen(true)
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen()
        setIsFullScreen(false)
      }
    }
  }

  const handleCopy = async () => {
     if (!activePageId) return
     const page = pages.find(p => p.id === activePageId)
     if (page && page.content) {
        try {
           await navigator.clipboard.writeText(page.content)
           setCopied(true)
           setTimeout(() => setCopied(false), 2000)
        } catch (err) {
           console.error('Failed to copy!', err)
        }
     }
     }




  const captureExportJpeg = async () => {
    if (!activePage) return null
    return capturePageJpeg(activePage, pageWidth)
  }

  const handleExportJPG = async () => {
    try {
      const captured = await captureExportJpeg()
      if (!captured) return
      const link = document.createElement('a')
      link.href = captured.dataUrl
      link.download = `${sanitizeFilename(activePage?.title)}.jpg`
      link.click()
    } catch (err) {
      console.error('Export Failed', err)
      throw err
    }
  }

  const handleExportPDF = async () => {
    try {
      const captured = await captureExportJpeg()
      if (!captured) return

      const img = await new Promise((resolve, reject) => {
        const image = new Image()
        image.onload = () => resolve(image)
        image.onerror = reject
        image.src = captured.dataUrl
      })

      // Use mm + true image aspect so jsPDF does not clip (unit:"px" often crops on the right).
      const PX_TO_MM = 25.4 / 96
      let widthMm = (img.naturalWidth / captured.pixelRatio) * PX_TO_MM
      let heightMm = (img.naturalHeight / captured.pixelRatio) * PX_TO_MM

      // jsPDF has practical page-size limits; scale down if needed, keep aspect ratio.
      const MAX_MM = 5000
      const scale = Math.min(1, MAX_MM / Math.max(widthMm, heightMm))
      widthMm *= scale
      heightMm *= scale

      const pdf = new jsPDF({
        orientation: widthMm > heightMm ? 'landscape' : 'portrait',
        unit: 'mm',
        format: [widthMm, heightMm],
        compress: true,
      })

      pdf.addImage(captured.dataUrl, 'JPEG', 0, 0, widthMm, heightMm, undefined, 'FAST')
      pdf.save(`${sanitizeFilename(activePage?.title)}.pdf`)
    } catch (err) {
      console.error('PDF Export Failed', err)
      throw err
    }
  }

  const handleExportFormat = async (formatId) => {
    if (!activePage) return
    setExportBusyId(formatId)
    try {
      if (formatId === 'md') exportMarkdown(activePage)
      else if (formatId === 'html') exportHtml(activePage, pageWidth)
      else if (formatId === 'txt') exportPlainText(activePage)
      else if (formatId === 'jpg') await handleExportJPG()
      else if (formatId === 'pdf') await handleExportPDF()
      setShowExportDialog(false)
      showToast(`Exported as ${formatId === 'md' ? 'Markdown' : formatId === 'html' ? 'HTML' : formatId === 'txt' ? 'text' : formatId.toUpperCase()}`)
    } catch (err) {
      console.error(err)
      showToast('Export failed')
    } finally {
      setExportBusyId(null)
    }
  }

  const handleImportClick = () => {
    setShowMoreMenu(false)
    importInputRef.current?.click()
  }

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    const lower = file.name.toLowerCase()
    if (!lower.endsWith('.md') && !lower.endsWith('.txt') && !lower.endsWith('.markdown') && !lower.endsWith('.text')) {
      showToast('Use a .md or .txt file')
      return
    }

    try {
      const text = await file.text()
      const title = titleFromFilename(file.name)
      importPage({ title, content: text })
      showToast(`Imported “${title}”`)
    } catch (err) {
      console.error(err)
      showToast('Import failed')
    }
  }

  const cyclePageWidth = () => {
    const widths = ['standard', 'wide', 'full']
    const nextIndex = (widths.indexOf(pageWidth) + 1) % widths.length
    setPageWidth(widths[nextIndex])
  }

  const getWidthClass = () => {
     switch (pageWidth) {
        case 'wide': return 'max-w-5xl'
        case 'full': return 'max-w-none'
        default: return 'max-w-3xl' // standard
     }
  }

  return (
    <div className="flex min-h-screen bg-white text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100 font-sans">
      <Sidebar />

      <div className="flex-1 transition-all duration-300 ease-in-out relative">
        {/* Top chrome: sidebar · toolbar · actions — always one line */}
        <div className="pointer-events-none fixed top-4 right-4 left-4 z-50 flex items-center gap-3">
           <div className="pointer-events-auto shrink-0">
             <button
               onClick={toggleSidebar}
               className="p-2 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 bg-white/50 dark:bg-zinc-950/50 backdrop-blur-sm rounded-md transition-colors group"
               title="Toggle Sidebar"
             >
               <BookOpen size={20} className={clsx("transition-transform group-hover:scale-105", isSidebarOpen && "text-zinc-900 dark:text-zinc-100")} />
             </button>
           </div>

           <div
             id="fixed-toolbar-slot"
             className="pointer-events-auto flex min-h-10 min-w-0 flex-1 items-center justify-center"
           />

           <div className="pointer-events-auto shrink-0 flex items-center gap-1 bg-white/50 dark:bg-zinc-950/50 backdrop-blur-sm p-1 rounded-md border border-zinc-200/50 dark:border-zinc-800/50 shadow-sm">
           {showCounter && (
             <div className="px-3 text-xs font-medium text-zinc-500 border-r border-zinc-200 dark:border-zinc-800 mr-1 pr-3">
               {wordCount} words
             </div>
           )}
           <ThemeToggle />
           <button
             onClick={handleCopy}
             className="p-2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 rounded-md transition-colors relative"
             title="Copy to Clipboard"
           >
             {copied ? <Check size={18} className="text-green-500" /> : <Copy size={18} />}
           </button>


           
           <div className="relative">
             <button
               onClick={() => setShowMoreMenu(!showMoreMenu)}
               className={clsx(
                 "p-2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 rounded-md transition-colors",
                 showMoreMenu && "bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300"
               )}
               title="More Options"
             >
               <MoreHorizontal size={18} />
             </button>

             {/* Dropdown Menu */}
             {showMoreMenu && (
               <>
                 <div 
                   className="fixed inset-0 z-40" 
                   onClick={() => setShowMoreMenu(false)}
                 />
                 <div className="absolute right-0 top-full mt-2 w-56 rounded-lg border border-zinc-200 bg-white p-1 shadow-lg dark:border-zinc-800 dark:bg-zinc-900 z-50 animate-in fade-in zoom-in-95 origin-top-right">
                   <button
                     onClick={() => {
                       toggleEditorMode()
                       setShowMoreMenu(false)
                     }}
                     className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                   >
                     {editorMode === 'richtext' ? <FileCode size={16} /> : <FileText size={16} />}
                     <span className="flex-1 text-left">{editorMode === 'richtext' ? 'Markdown mode' : 'Rich-text mode'}</span>
                     <span className="text-xs text-zinc-400 dark:text-zinc-500 tabular-nums">{modeShortcutLabel}</span>
                   </button>
                   <button
                     onClick={() => {
                       toggleBubbleToolbar()
                       setShowMoreMenu(false)
                     }}
                     className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                   >
                     <MessageSquare size={16} />
                     <span>{showBubbleToolbar ? 'Disable Bubble' : 'Enable Bubble'}</span>
                   </button>
                   <button
                     onClick={() => {
                       toggleFixedToolbar()
                       setShowMoreMenu(false)
                     }}
                     className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                   >
                     <PanelTop size={16} />
                     <span>{showFixedToolbar ? 'Disable Fixed' : 'Enable Fixed'}</span>
                   </button>
                   <button
                     onClick={() => {
                        toggleCounter()
                        setShowMoreMenu(false)
                     }}
                     className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                   >
                     <Type size={16} />
                     <span>{showCounter ? 'Hide counter' : 'Show counter'}</span>
                   </button>
                   <button
                     onClick={() => {
                        toggleFullScreen()
                        setShowMoreMenu(false)
                     }}
                     className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800 border-t border-zinc-100 dark:border-zinc-800/50 mt-1 pt-2"
                   >
                     {isFullScreen ? <Minimize size={16} /> : <Maximize size={16} />}
                     <span>{isFullScreen ? 'Exit full screen' : 'Full screen'}</span>
                   </button>
                   <button
                     onClick={() => {
                        cyclePageWidth()
                        setShowMoreMenu(false)
                     }}
                     className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                   >
                     <MoveHorizontal size={16} />
                     <span>Width: {pageWidth === 'standard' ? 'Default' : pageWidth === 'wide' ? 'Wide' : 'Full'}</span>
                   </button>
                   <button
                     onClick={handleImportClick}
                     className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800 border-t border-zinc-100 dark:border-zinc-800/50 mt-1 pt-2"
                   >
                     <Upload size={16} />
                     <span>Import…</span>
                   </button>
                   <button
                     onClick={() => {
                        setShowMoreMenu(false)
                        setShowExportDialog(true)
                     }}
                     className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                   >
                     <Download size={16} />
                     <span>Export…</span>
                   </button>
                   <button
                     onClick={() => {
                       if (!activePageId) return
                       savePageSnapshot(activePageId, {
                         source: 'manual',
                         label: 'Saved version',
                       })
                       setShowMoreMenu(false)
                       showToast('Version saved')
                     }}
                     className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800 border-t border-zinc-100 dark:border-zinc-800/50 mt-1 pt-2"
                   >
                     <History size={16} />
                     <span className="flex-1 text-left">Save version</span>
                     <span className="text-xs text-zinc-400 dark:text-zinc-500 tabular-nums">{saveVersionShortcutLabel}</span>
                   </button>
                   {activeSnapshots.length > 0 && (
                     <div className="mt-1 max-h-40 overflow-y-auto border-t border-zinc-100 pt-1 dark:border-zinc-800/50">
                       <div className="px-3 py-1 text-[10px] font-medium uppercase tracking-wide text-zinc-400">
                         Versions
                       </div>
                       {activeSnapshots.slice(0, 10).map((snap, index) => (
                         <button
                           key={snap.id}
                           type="button"
                           onClick={() => {
                             if (!activePageId) return
                             restorePageSnapshot(activePageId, snap.id)
                             setShowMoreMenu(false)
                             showToast('Version restored')
                           }}
                           className="flex w-full flex-col items-start rounded-md px-3 py-1.5 text-left text-sm text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                         >
                           <span className="truncate w-full">
                             <span className="tabular-nums text-zinc-400">
                               {activeSnapshots.length - index}.
                             </span>{' '}
                             {snap.label}
                           </span>
                           <span className="text-[10px] text-zinc-400">
                             {formatSnapshotTime(snap.createdAt)}
                             {snap.source === 'manual' ? ' · manual' : ' · auto'}
                           </span>
                         </button>
                       ))}
                     </div>
                   )}
                 </div>
               </>
             )}
           </div>
           </div>
        </div>


        <main id="main-content" className={clsx("mx-auto px-8 pt-24 pb-12 transition-all duration-300 min-h-screen", getWidthClass())}>
          {children}
        </main>
      </div>

      <input
        ref={importInputRef}
        type="file"
        accept=".md,.txt,.markdown,.text,text/markdown,text/plain"
        className="hidden"
        onChange={handleImportFile}
      />

      <ExportDialog
        open={showExportDialog}
        pageTitle={activePage?.title || 'Untitled page'}
        onClose={() => !exportBusyId && setShowExportDialog(false)}
        onExport={handleExportFormat}
        busyId={exportBusyId}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 z-[110] -translate-x-1/2 rounded-full border border-zinc-200 bg-white px-4 py-2 text-sm text-zinc-700 shadow-lg dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 animate-in fade-in slide-in-from-bottom-2"
        >
          {toast}
        </div>
      )}

      {showGoTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="fixed bottom-10 right-4 z-50 flex h-10 w-10 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-500 shadow-md transition hover:text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          title="Go to top"
          aria-label="Go to top"
        >
          <ArrowUp size={18} />
        </button>
      )}

      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-3 right-3 z-40 select-none text-[11px] tabular-nums text-zinc-400 dark:text-zinc-600"
      >
        {pageSizeLabel}
        <span className="mx-1.5 text-zinc-300 dark:text-zinc-700">·</span>
        v{appVersion}
      </div>

    </div>
  )
}

function formatByteSize(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`
  if (bytes < 1024 * 1024) {
    const kb = bytes / 1024
    return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`
  }
  const mb = bytes / (1024 * 1024)
  return `${mb < 10 ? mb.toFixed(2) : mb.toFixed(1)} MB`
}

function ThemeToggle() {
  const [isDark, setIsDark] = useState(false)

  useEffect(() => {
    if (localStorage.theme === 'dark' || (!('theme' in localStorage) && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      document.documentElement.classList.add('dark')
      setIsDark(true)
    } else {
      document.documentElement.classList.remove('dark')
      setIsDark(false)
    }
  }, [])

  const toggleTheme = () => {
    if (isDark) {
      document.documentElement.classList.remove('dark')
      localStorage.theme = 'light'
      setIsDark(false)
    } else {
      document.documentElement.classList.add('dark')
      localStorage.theme = 'dark'
      setIsDark(true)
    }
  }

  return (
    <button
      onClick={toggleTheme}
      className="p-2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 rounded-md transition-colors"
      title="Toggle Theme"
    >
      {isDark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  )
}
