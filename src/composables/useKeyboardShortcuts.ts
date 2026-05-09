import { onMounted, onUnmounted } from 'vue'
import { useDocumentStore } from '@/stores/document'
import { useAnnotationTool } from './useAnnotationTool'

const isInteractiveTarget = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true
  if (target.isContentEditable) return true
  return false
}

export const useKeyboardShortcuts = () => {
  const store = useDocumentStore()
  const { selectedAnnotationId } = useAnnotationTool()

  const handler = (event: KeyboardEvent) => {
    if (isInteractiveTarget(event.target)) return

    const meta = event.metaKey || event.ctrlKey
    const key = event.key.toLowerCase()

    if (meta && key === 'z' && !event.shiftKey) {
      event.preventDefault()
      store.undo()
      return
    }
    if (meta && key === 'z' && event.shiftKey) {
      event.preventDefault()
      store.redo()
      return
    }
    if (event.key === 'Delete' || event.key === 'Backspace') {
      const annId = selectedAnnotationId.value
      if (annId && store.activePageId) {
        const list = store.annotations[store.activePageId] ?? []
        if (list.some((a) => a.id === annId)) {
          event.preventDefault()
          store.removeAnnotation(store.activePageId, annId)
          selectedAnnotationId.value = null
          return
        }
      }
      if (!store.activePageId || store.pages.length <= 1) return
      event.preventDefault()
      store.deletePage(store.activePageId)
      return
    }
    if (key === 'r' && !meta) {
      if (!store.activePageId) return
      event.preventDefault()
      store.rotatePage(store.activePageId)
    }
  }

  onMounted(() => {
    window.addEventListener('keydown', handler)
  })
  onUnmounted(() => {
    window.removeEventListener('keydown', handler)
  })
}
