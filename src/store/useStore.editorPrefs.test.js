import { beforeEach, describe, expect, it } from 'vitest'
import { useStore } from './useStore.js'

describe('editor prefs', () => {
  beforeEach(() => {
    useStore.setState({
      editorMode: 'richtext',
      showBubbleToolbar: true,
      showFixedToolbar: true,
    })
  })

  it('toggles editor mode', () => {
    useStore.getState().toggleEditorMode()
    expect(useStore.getState().editorMode).toBe('markdown')
    useStore.getState().toggleEditorMode()
    expect(useStore.getState().editorMode).toBe('richtext')
  })

  it('toggles bubble and fixed toolbars', () => {
    useStore.getState().toggleBubbleToolbar()
    expect(useStore.getState().showBubbleToolbar).toBe(false)
    useStore.getState().toggleFixedToolbar()
    expect(useStore.getState().showFixedToolbar).toBe(false)
  })

  it('setEditorMode sets explicit mode', () => {
    useStore.getState().setEditorMode('markdown')
    expect(useStore.getState().editorMode).toBe('markdown')
  })
})
