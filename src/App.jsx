
import { useEffect } from 'react'
import Layout from './components/Layout'
import Editor from './components/Editor'
import { useStore } from './store/useStore'

function App() {
  const { pages, activePageId, setActivePage, addPage } = useStore()

  useEffect(() => {
    // Initialize store (create page if empty, or ensure active page)
    addPage.initStore?.() || useStore.getState().initStore()
  }, []) // Run once on mount

  return (
    <Layout>
      <Editor />
    </Layout>
  )
}

export default App
