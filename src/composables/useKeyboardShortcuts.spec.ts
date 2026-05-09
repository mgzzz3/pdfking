import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it } from 'vitest'
import { useKeyboardShortcuts } from './useKeyboardShortcuts'
import { useDocumentStore } from '@/stores/document'

const Host = defineComponent({
  setup() {
    useKeyboardShortcuts()
    return () => h('div')
  }
})

const press = (key: string, opts: { meta?: boolean; shift?: boolean } = {}) => {
  const event = new KeyboardEvent('keydown', {
    key,
    ctrlKey: opts.meta,
    metaKey: opts.meta,
    shiftKey: opts.shift,
    bubbles: true,
    cancelable: true
  })
  window.dispatchEvent(event)
}

describe('useKeyboardShortcuts', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    const store = useDocumentStore()
    store.importSource({
      bytes: new Uint8Array([0x25, 0x50, 0x44, 0x46]),
      pageCount: 3,
      fileName: 'a.pdf'
    })
  })

  it('undoes on Cmd/Ctrl+Z', () => {
    const wrapper = mount(Host)
    const store = useDocumentStore()
    store.rotatePage(store.pages[0]!.id)
    expect(store.pages[0]?.rotation).toBe(90)
    press('z', { meta: true })
    expect(store.pages[0]?.rotation).toBe(0)
    wrapper.unmount()
  })

  it('redoes on Cmd/Ctrl+Shift+Z', () => {
    const wrapper = mount(Host)
    const store = useDocumentStore()
    store.rotatePage(store.pages[0]!.id)
    store.undo()
    press('z', { meta: true, shift: true })
    expect(store.pages[0]?.rotation).toBe(90)
    wrapper.unmount()
  })

  it('rotates the active page on R', () => {
    const wrapper = mount(Host)
    const store = useDocumentStore()
    expect(store.pages[0]?.rotation).toBe(0)
    press('r')
    expect(store.pages[0]?.rotation).toBe(90)
    wrapper.unmount()
  })

  it('deletes the active page on Delete', () => {
    const wrapper = mount(Host)
    const store = useDocumentStore()
    expect(store.pages).toHaveLength(3)
    press('Delete')
    expect(store.pages).toHaveLength(2)
    wrapper.unmount()
  })

  it('does not delete when only one page remains', () => {
    setActivePinia(createPinia())
    const store = useDocumentStore()
    store.importSource({
      bytes: new Uint8Array([0x25, 0x50, 0x44, 0x46]),
      pageCount: 1,
      fileName: 'a.pdf'
    })
    const wrapper = mount(Host)
    press('Delete')
    expect(store.pages).toHaveLength(1)
    wrapper.unmount()
  })

  it('ignores key presses inside text inputs', () => {
    const wrapper = mount(Host, { attachTo: document.body })
    const store = useDocumentStore()
    const input = document.createElement('input')
    document.body.appendChild(input)
    input.focus()
    const event = new KeyboardEvent('keydown', {
      key: 'r',
      bubbles: true
    })
    input.dispatchEvent(event)
    expect(store.pages[0]?.rotation).toBe(0)
    document.body.removeChild(input)
    wrapper.unmount()
  })
})
