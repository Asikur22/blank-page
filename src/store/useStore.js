
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { nanoid } from 'nanoid'

// Helper to generate a new page
const createPage = () => ({
  id: nanoid(10),
  title: '',
  content: '',
  updatedAt: Date.now(),
  isCustomTitle: false,
})

export const useStore = create(
  persist(
    (set, get) => ({
      pages: [],
      activePageId: null,

      isSidebarOpen: false,
      showCounter: false,
      pageWidth: 'standard', // 'standard', 'wide', 'full'

      editorMode: 'richtext',
      showBubbleToolbar: true,
      showFixedToolbar: true,

      toggleCounter: () => set((state) => ({ showCounter: !state.showCounter })),
      setPageWidth: (width) =>
        set((state) => ({
          pageWidth: width,
          ...(width === 'full' && state.isSidebarOpen ? { isSidebarOpen: false } : {}),
        })),

      toggleEditorMode: () =>
        set((state) => ({
          editorMode: state.editorMode === 'richtext' ? 'markdown' : 'richtext',
        })),
      setEditorMode: (mode) => set({ editorMode: mode }),
      toggleBubbleToolbar: () =>
        set((state) => ({ showBubbleToolbar: !state.showBubbleToolbar })),
      toggleFixedToolbar: () =>
        set((state) => ({ showFixedToolbar: !state.showFixedToolbar })),

      addPage: () => {
        const newPage = createPage()
        set((state) => ({
          pages: [newPage, ...state.pages],
          activePageId: newPage.id,
        }))
      },

      /** Create a page from imported file content and focus it. */
      importPage: ({ title, content }) => {
        const newPage = {
          ...createPage(),
          title: title || 'Imported page',
          content: content || '',
          isCustomTitle: true,
        }
        set((state) => ({
          pages: [newPage, ...state.pages],
          activePageId: newPage.id,
          isSidebarOpen: true,
        }))
        return newPage.id
      },

      deletePage: (id) =>
        set((state) => {
          const newPages = state.pages.filter((p) => p.id !== id)
          // If we deleted the active page, switch to the first one or null
          let newActiveId = state.activePageId
          if (id === state.activePageId) {
            newActiveId = newPages.length > 0 ? newPages[0].id : null
          }
          return { pages: newPages, activePageId: newActiveId }
        }),

      updatePage: (id, updates) =>
        set((state) => ({
          pages: state.pages.map((p) =>
            p.id === id ? { ...p, ...updates, updatedAt: Date.now() } : p
          ),
        })),

      setActivePage: (id) => set({ activePageId: id }),
      
      toggleSidebar: () => set((state) => ({ isSidebarOpen: !state.isSidebarOpen })),
      hideSidebarIfFullWidth: () =>
        set((state) => {
          if (state.pageWidth === 'full' && state.isSidebarOpen) {
            return { isSidebarOpen: false }
          }
          return {}
        }),
      initStore: () =>
        set((state) => {
          if (state.pages.length === 0) {
              const newPage = createPage()
              return { 
                  pages: [newPage],
                  activePageId: newPage.id
              }
          }
          if (!state.activePageId && state.pages.length > 0) {
              return { activePageId: state.pages[0].id }
          }
          return {}
        }),
    }),
    {
      name: 'blank-page-storage',
    }
  )
)
