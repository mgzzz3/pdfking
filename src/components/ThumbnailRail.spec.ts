import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { nextTick } from 'vue'

vi.mock('@/composables/usePdfRenderer', () => ({
  usePdfRenderer: () => ({
    renderToCanvas: vi.fn(async () => {})
  })
}))

import ThumbnailRail from './ThumbnailRail.vue'
import { useDocumentStore } from '@/stores/document'

const seedStore = (pageCount = 3) => {
  setActivePinia(createPinia())
  const store = useDocumentStore()
  store.importSource({
    bytes: new Uint8Array([0x25, 0x50, 0x44, 0x46]),
    pageCount,
    fileName: 'a.pdf'
  })
  return store
}

const RAIL_RECT: DOMRect = {
  top: 0,
  bottom: 500,
  left: 0,
  right: 200,
  height: 500,
  width: 200,
  x: 0,
  y: 0,
  toJSON: () => ({})
}

const offscreenSlotRect = (offset: number): DOMRect => ({
  top: offset,
  bottom: offset + 100,
  left: 0,
  right: 200,
  height: 100,
  width: 200,
  x: 0,
  y: offset,
  toJSON: () => ({})
})

const onscreenSlotRect: DOMRect = {
  top: 100,
  bottom: 200,
  left: 0,
  right: 200,
  height: 100,
  width: 200,
  x: 0,
  y: 100,
  toJSON: () => ({})
}

type RectMap = WeakMap<Element, DOMRect>

const installRectStub = (rects: RectMap, fallback: DOMRect = RAIL_RECT) => {
  const original = Element.prototype.getBoundingClientRect
  Element.prototype.getBoundingClientRect = function () {
    const r = rects.get(this)
    if (r) return r
    if (this.classList?.contains('thumbnail-rail')) return RAIL_RECT
    return fallback
  }
  return () => {
    Element.prototype.getBoundingClientRect = original
  }
}

describe('ThumbnailRail', () => {
  let scrollSpy: MockInstance<[arg?: boolean | ScrollIntoViewOptions], void>
  const scrollContexts: Element[] = []
  let restoreRects: (() => void) | null = null

  beforeEach(() => {
    seedStore()
    scrollContexts.length = 0
    scrollSpy = vi
      .spyOn(Element.prototype, 'scrollIntoView')
      .mockImplementation(function (this: Element) {
        scrollContexts.push(this)
      })
  })

  afterEach(() => {
    scrollSpy.mockRestore()
    restoreRects?.()
    restoreRects = null
  })

  it('renders one ThumbnailItem per page', () => {
    const wrapper = mount(ThumbnailRail)
    expect(wrapper.findAll('[data-testid^="thumbnail-item-"]')).toHaveLength(3)
  })

  it('marks the active thumbnail with the active class', () => {
    const wrapper = mount(ThumbnailRail)
    const item = wrapper.find('[data-testid="thumbnail-item-0"]')
    expect(item.classes()).toContain('thumbnail-item--active')
  })

  it('sets the active page when a thumbnail is clicked', async () => {
    const wrapper = mount(ThumbnailRail)
    const store = useDocumentStore()
    const targetId = store.pages[1]!.id
    await wrapper.find('[data-testid="thumbnail-item-1"]').trigger('click')
    expect(store.activePageId).toBe(targetId)
  })

  it('rotates a page when its rotate action is clicked', async () => {
    const wrapper = mount(ThumbnailRail)
    await wrapper.find('[data-testid="thumbnail-action-rotate-0"]').trigger('click')
    const store = useDocumentStore()
    expect(store.pages[0]?.rotation).toBe(90)
  })

  it('deletes a page when its delete action is clicked', async () => {
    const wrapper = mount(ThumbnailRail)
    await wrapper.find('[data-testid="thumbnail-action-delete-1"]').trigger('click')
    const store = useDocumentStore()
    expect(store.pages).toHaveLength(2)
  })

  it('reorders pages on drag-and-drop', async () => {
    const wrapper = mount(ThumbnailRail)
    const store = useDocumentStore()
    const idsBefore = store.pages.map((p) => p.id)
    const items = wrapper.findAll('.thumbnail-rail__slot')
    const dt = {
      effectAllowed: 'move',
      dropEffect: 'move',
      setData: () => {},
      getData: () => '0',
      types: ['text/plain']
    }
    await items[0]!.trigger('dragstart', { dataTransfer: dt })
    await items[2]!.trigger('dragover', { dataTransfer: dt })
    await items[2]!.trigger('drop', { dataTransfer: dt })
    expect(store.pages.map((p) => p.id)).toEqual([idsBefore[1], idsBefore[2], idsBefore[0]])
  })

  it('auto-scrolls the rail to center the new active thumbnail on programmatic navigation', async () => {
    setActivePinia(createPinia())
    const store = useDocumentStore()
    store.importSource({
      bytes: new Uint8Array([0x25, 0x50, 0x44, 0x46]),
      pageCount: 50,
      fileName: 'long.pdf'
    })

    const wrapper = mount(ThumbnailRail, { attachTo: document.body })
    await nextTick()
    scrollSpy.mockClear()

    const slots = wrapper.findAll('.thumbnail-rail__slot')
    const targetSlot = slots[40]!.element
    const rects: RectMap = new WeakMap()
    rects.set(targetSlot, offscreenSlotRect(2000))
    restoreRects = installRectStub(rects)

    store.setActivePage(store.pages[40]!.id)
    await nextTick()
    await nextTick()

    expect(scrollSpy).toHaveBeenCalledTimes(1)
    expect(scrollSpy).toHaveBeenCalledWith(
      expect.objectContaining({ block: 'center', behavior: 'smooth' })
    )
    expect(scrollContexts[0]).toBe(targetSlot)
    wrapper.unmount()
  })

  it('does not auto-scroll when the user clicks a thumbnail', async () => {
    setActivePinia(createPinia())
    const store = useDocumentStore()
    store.importSource({
      bytes: new Uint8Array([0x25, 0x50, 0x44, 0x46]),
      pageCount: 50,
      fileName: 'long.pdf'
    })

    const wrapper = mount(ThumbnailRail, { attachTo: document.body })
    await nextTick()
    scrollSpy.mockClear()

    const slots = wrapper.findAll('.thumbnail-rail__slot')
    const targetSlot = slots[5]!.element
    const rects: RectMap = new WeakMap()
    rects.set(targetSlot, offscreenSlotRect(2000))
    restoreRects = installRectStub(rects)

    await wrapper.find('[data-testid="thumbnail-item-5"]').trigger('click')
    await nextTick()
    await nextTick()

    expect(store.activePageId).toBe(store.pages[5]!.id)
    expect(scrollSpy).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('does not auto-scroll while a drag is in progress', async () => {
    setActivePinia(createPinia())
    const store = useDocumentStore()
    store.importSource({
      bytes: new Uint8Array([0x25, 0x50, 0x44, 0x46]),
      pageCount: 50,
      fileName: 'long.pdf'
    })

    const wrapper = mount(ThumbnailRail, { attachTo: document.body })
    await nextTick()
    scrollSpy.mockClear()

    const slots = wrapper.findAll('.thumbnail-rail__slot')
    const targetSlot = slots[20]!.element
    const rects: RectMap = new WeakMap()
    rects.set(targetSlot, offscreenSlotRect(1500))
    restoreRects = installRectStub(rects)

    const dt = {
      effectAllowed: 'move',
      dropEffect: 'move',
      setData: () => {},
      getData: () => '0',
      types: ['text/plain']
    }
    await slots[0]!.trigger('dragstart', { dataTransfer: dt })

    store.setActivePage(store.pages[20]!.id)
    await nextTick()
    await nextTick()
    expect(scrollSpy).not.toHaveBeenCalled()

    await slots[0]!.trigger('dragend')
    await nextTick()
    await nextTick()
    expect(scrollSpy).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('does not auto-scroll for short documents that fit in the viewport', async () => {
    const store = useDocumentStore()
    const wrapper = mount(ThumbnailRail, { attachTo: document.body })
    await nextTick()
    scrollSpy.mockClear()

    const slots = wrapper.findAll('.thumbnail-rail__slot')
    const targetSlot = slots[2]!.element
    const rects: RectMap = new WeakMap()
    rects.set(targetSlot, onscreenSlotRect)
    restoreRects = installRectStub(rects)

    store.setActivePage(store.pages[2]!.id)
    await nextTick()
    await nextTick()

    expect(scrollSpy).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('centers the active thumbnail on initial mount with instant scroll', async () => {
    setActivePinia(createPinia())
    const store = useDocumentStore()
    store.importSource({
      bytes: new Uint8Array([0x25, 0x50, 0x44, 0x46]),
      pageCount: 50,
      fileName: 'long.pdf'
    })
    store.setActivePage(store.pages[30]!.id)

    const rects: RectMap = new WeakMap()
    let unstub: (() => void) | null = null
    const original = Element.prototype.getBoundingClientRect
    Element.prototype.getBoundingClientRect = function () {
      const r = rects.get(this)
      if (r) return r
      if (this.classList?.contains('thumbnail-rail')) return RAIL_RECT
      if (this.classList?.contains('thumbnail-rail__slot')) {
        return offscreenSlotRect(2000)
      }
      return RAIL_RECT
    }
    unstub = () => {
      Element.prototype.getBoundingClientRect = original
    }
    restoreRects = unstub

    const wrapper = mount(ThumbnailRail, { attachTo: document.body })
    await nextTick()
    await nextTick()

    expect(scrollSpy).toHaveBeenCalledTimes(1)
    expect(scrollSpy).toHaveBeenCalledWith(
      expect.objectContaining({ block: 'center', behavior: 'auto' })
    )
    wrapper.unmount()
  })
})
