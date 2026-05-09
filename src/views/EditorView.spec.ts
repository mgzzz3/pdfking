import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import EditorView from './EditorView.vue'
import ThumbnailRail from '@/components/ThumbnailRail.vue'
import PageCanvas from '@/components/PageCanvas.vue'
import AnnotationToolbar from '@/components/AnnotationToolbar.vue'
import { useDocumentStore } from '@/stores/document'

describe('EditorView', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    const store = useDocumentStore()
    store.importSource({
      bytes: new Uint8Array([0x25, 0x50, 0x44, 0x46]),
      pageCount: 2,
      fileName: 'one.pdf'
    })
  })

  const mountEditor = () =>
    mount(EditorView, {
      global: {
        stubs: {
          ThumbnailRail: true,
          PageCanvas: true,
          AnnotationToolbar: true,
          SplitDialog: true,
          ElButton: { template: '<button :disabled="$attrs.disabled"><slot /></button>' }
        }
      }
    })

  it('mounts ThumbnailRail, PageCanvas, and AnnotationToolbar', () => {
    const wrapper = mountEditor()
    expect(wrapper.findComponent(ThumbnailRail).exists()).toBe(true)
    expect(wrapper.findComponent(PageCanvas).exists()).toBe(true)
    expect(wrapper.findComponent(AnnotationToolbar).exists()).toBe(true)
  })

  it('exposes a toolbar with editor actions', () => {
    const wrapper = mountEditor()
    const text = wrapper.text()
    expect(text).toContain('Undo')
    expect(text).toContain('Redo')
    expect(text).toContain('Export')
  })
})
