
import { Menu, Copy, Moon, Sun, Check, BookOpen, MoreHorizontal, Maximize, Minimize, Type, Download, MoveHorizontal, FileCode, FileText, MessageSquare, PanelTop } from 'lucide-react'
import Sidebar from './Sidebar'
import { useStore } from '../store/useStore'
import { useState, useEffect } from 'react'
import clsx from 'clsx'
import * as htmlToImage from 'html-to-image'
import { jsPDF } from 'jspdf'
import { countWordsFromMarkdown } from '../lib/markdown'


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
  } = useStore()
  const [copied, setCopied] = useState(false)
  const [showMoreMenu, setShowMoreMenu] = useState(false)
  const [isFullScreen, setIsFullScreen] = useState(false)


  const activePage = pages.find(p => p.id === activePageId)
  const wordCount = countWordsFromMarkdown(activePage?.content || '')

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




  const handleExport = () => {
    if (!activePageId) return
    const page = pages.find(p => p.id === activePageId)
    if (page) {
      const element = document.createElement('a')
      const file = new Blob([page.content], { type: 'text/plain' })
      element.href = URL.createObjectURL(file)
      element.download = `${page.title || 'untitled'}.txt`
      document.body.appendChild(element)
      element.click()
      document.body.removeChild(element)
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

  const handleExportJPG = async () => {
     const element = document.getElementById('main-content')
     if (!element) return

     try {
       // Temporarily force background color for screenshot
       const originalBg = element.style.backgroundColor
       element.style.backgroundColor = document.documentElement.classList.contains('dark') ? '#09090b' : '#ffffff' 
       
       const dataUrl = await htmlToImage.toJpeg(element, {
         quality: 0.95,
         backgroundColor: document.documentElement.classList.contains('dark') ? '#09090b' : '#ffffff',
         style: {
            margin: '0',
            padding: '40px', // Standard document padding
            minHeight: 'auto',
            height: 'auto',
            top: '0',
            left: '0',
            transform: 'none',
            maxWidth: 'none', // Allow it to expand if needed, or stick to width.
            width: '800px', // Force a standard width for the JPG to look like a document
         }
       })
       
       element.style.backgroundColor = originalBg

       const link = document.createElement('a')
       link.href = dataUrl
       link.download = `${activePage?.title || 'untitled'}.jpg`
       link.click()
     } catch (err) {
       console.error('Export Failed', err)
     }
  }

  const handleExportPDF = async () => {
    const element = document.getElementById('main-content')
    if (!element) return

    try {
       const isDark = document.documentElement.classList.contains('dark')
       
       const dataUrl = await htmlToImage.toJpeg(element, {
         quality: 0.95,
         backgroundColor: isDark ? '#09090b' : '#ffffff',
         style: {
            margin: '0',
            padding: '40px',
            minHeight: 'auto',
            height: 'auto',
            top: '0',
            left: '0',
            maxWidth: 'none',
            width: '800px', // Standard PDF-like width
         }
       })

       const img = new Image()
       img.src = dataUrl
       img.onload = () => {
          const pdf = new jsPDF({
            orientation: 'portrait',
            unit: 'px',
            format: [img.width, img.height] 
          })

          pdf.addImage(dataUrl, 'JPEG', 0, 0, img.width, img.height)
          pdf.save(`${activePage?.title || 'untitled'}.pdf`)
       }
     } catch (err) {
       console.error('PDF Export Failed', err)
     }
  }

  return (
    <div className="flex min-h-screen bg-white text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100 font-sans">
      <Sidebar />

      <div className="flex-1 transition-all duration-300 ease-in-out relative">
        {/* Floating Sidebar Toggle (Logo) */}
        <div className="fixed top-4 left-4 z-50">
           <button
             onClick={toggleSidebar}
             className="p-2 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 bg-white/50 dark:bg-zinc-950/50 backdrop-blur-sm rounded-md transition-colors group"
             title="Toggle Sidebar"
           >
             <BookOpen size={20} className={clsx("transition-transform group-hover:scale-105", isSidebarOpen && "text-zinc-900 dark:text-zinc-100")} />
           </button>
        </div>



        {/* Floating Actions */}
        <div className="fixed top-4 right-4 z-50 flex items-center gap-1 bg-white/50 dark:bg-zinc-950/50 backdrop-blur-sm p-1 rounded-md border border-zinc-200/50 dark:border-zinc-800/50 shadow-sm">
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
                 <div className="absolute right-0 top-full mt-2 w-48 rounded-lg border border-zinc-200 bg-white p-1 shadow-lg dark:border-zinc-800 dark:bg-zinc-900 z-50 animate-in fade-in zoom-in-95 origin-top-right">
                   <button
                     onClick={() => {
                       toggleEditorMode()
                       setShowMoreMenu(false)
                     }}
                     className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                   >
                     {editorMode === 'richtext' ? <FileCode size={16} /> : <FileText size={16} />}
                     <span>{editorMode === 'richtext' ? 'Markdown mode' : 'Rich-text mode'}</span>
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
                     className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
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
                     <span className="capitalize">Width: {pageWidth}</span>
                   </button>
                   <button
                     onClick={() => {
                        handleExport()
                        setShowMoreMenu(false)
                     }}
                     className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800 border-t border-zinc-100 dark:border-zinc-800/50 mt-1 pt-2"
                   >
                     <Download size={16} />
                     <span>Export to .txt</span>
                   </button>
                   <button
                     onClick={() => {
                        handleExportJPG()
                        setShowMoreMenu(false)
                     }}
                     className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                   >
                     <Download size={16} />
                     <span>Export to .jpg</span>
                   </button>
                   <button
                     onClick={() => {
                        handleExportPDF()
                        setShowMoreMenu(false)
                     }}
                     className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                   >
                     <Download size={16} />
                     <span>Export to .pdf</span>
                   </button>
                 </div>
               </>
             )}
           </div>
        </div>


        <main id="main-content" className={clsx("mx-auto px-8 pt-24 pb-12 transition-all duration-300 min-h-screen", getWidthClass())}>
          {children}
        </main>
      </div>

    </div>
  )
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
