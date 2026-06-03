import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import AnnotationLayer, { type ViewportLike } from './AnnotationLayer.vue'
import { useAnnotationTool } from '@/composables/useAnnotationTool'
import { useDocumentStore, type PageRef } from '@/stores/document'

const fakeViewport = (): ViewportLike => ({
  width: 600,
  height: 800,
  viewBox: [0, 0, 600, 800],
  // Identity with y-flip — sufficient for routing-the-event tests.
  convertToPdfPoint: (x: number, y: number) => [x, 800 - y],
  convertToViewportPoint: (x: number, y: number) => [x, 800 - y]
})

const setup = () => {
  setActivePinia(createPinia())
  const store = useDocumentStore()
  store.importSource({
    bytes: new Uint8Array([0x25, 0x50, 0x44, 0x46]),
    pageCount: 1,
    fileName: 'a.pdf'
  })
  const page = store.pages[0] as PageRef
  return { store, page }
}

const dispatchPointer = (
  el: HTMLElement,
  type: 'pointerdown' | 'pointermove' | 'pointerup',
  clientX: number,
  clientY: number,
  rect: { left: number; top: number } = { left: 0, top: 0 }
) => {
  // jsdom does not yet support PointerEvent — synthesize via Event with the fields the layer reads.
  const event = new Event(type, { bubbles: true, cancelable: true }) as Event & {
    clientX: number
    clientY: number
    button: number
    pointerId: number
  }
  event.clientX = rect.left + clientX
  event.clientY = rect.top + clientY
  event.button = 0
  event.pointerId = 1
  el.dispatchEvent(event)
}

describe('AnnotationLayer', () => {
  beforeEach(() => {
    const { activeTool, color, strokeWidth, fontSize, selectedAnnotationId, whiteoutFill } =
      useAnnotationTool()
    activeTool.value = 'select'
    color.value = '#FF0000'
    strokeWidth.value = 2
    fontSize.value = 16
    selectedAnnotationId.value = null
    whiteoutFill.value = '#FFFFFF'
  })

  it('does nothing on click when the active tool is "select"', () => {
    const { store, page } = setup()
    const wrapper = mount(AnnotationLayer, {
      props: { page, viewport: fakeViewport() },
      attachTo: document.body
    })
    const layer = wrapper.find('[data-testid="annotation-layer"]').element as HTMLElement
    dispatchPointer(layer, 'pointerdown', 50, 50)
    expect(store.annotations[page.id]).toBeUndefined()
    wrapper.unmount()
  })

  it('creates a text annotation at the click position when text tool is active', () => {
    const { store, page } = setup()
    const { activeTool } = useAnnotationTool()
    activeTool.value = 'text'
    const wrapper = mount(AnnotationLayer, {
      props: { page, viewport: fakeViewport() },
      attachTo: document.body
    })
    const layer = wrapper.find('[data-testid="annotation-layer"]').element as HTMLElement
    dispatchPointer(layer, 'pointerdown', 100, 200)
    const list = store.annotations[page.id]
    expect(list).toHaveLength(1)
    const a = list?.[0]
    expect(a?.kind).toBe('text')
    if (a?.kind === 'text') {
      expect(a.x).toBe(100)
      expect(a.y).toBe(800 - 200) // y-flip via fake viewport
      expect(a.text).toBe('')
    }
    wrapper.unmount()
  })

  it('creates a highlight annotation after a drag with highlight tool active', () => {
    const { store, page } = setup()
    const { activeTool } = useAnnotationTool()
    activeTool.value = 'highlight'
    const wrapper = mount(AnnotationLayer, {
      props: { page, viewport: fakeViewport() },
      attachTo: document.body
    })
    const layer = wrapper.find('[data-testid="annotation-layer"]').element as HTMLElement
    dispatchPointer(layer, 'pointerdown', 50, 50)
    dispatchPointer(layer, 'pointermove', 150, 100)
    dispatchPointer(layer, 'pointerup', 150, 100)
    const list = store.annotations[page.id]
    expect(list).toHaveLength(1)
    expect(list?.[0]?.kind).toBe('highlight')
    wrapper.unmount()
  })

  it('discards drag rectangles smaller than the click threshold', () => {
    const { store, page } = setup()
    const { activeTool } = useAnnotationTool()
    activeTool.value = 'highlight'
    const wrapper = mount(AnnotationLayer, {
      props: { page, viewport: fakeViewport() },
      attachTo: document.body
    })
    const layer = wrapper.find('[data-testid="annotation-layer"]').element as HTMLElement
    dispatchPointer(layer, 'pointerdown', 50, 50)
    dispatchPointer(layer, 'pointermove', 51, 51)
    dispatchPointer(layer, 'pointerup', 51, 51)
    expect(store.annotations[page.id] ?? []).toHaveLength(0)
    wrapper.unmount()
  })

  it('places an image annotation centered on the click and reverts to select', () => {
    const { store, page } = setup()
    const { activeTool, pendingImage, selectedAnnotationId } = useAnnotationTool()
    activeTool.value = 'image'
    pendingImage.value = {
      bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47]),
      mimeType: 'image/png',
      naturalWidth: 100,
      naturalHeight: 50
    }
    const wrapper = mount(AnnotationLayer, {
      props: { page, viewport: fakeViewport() },
      attachTo: document.body
    })
    const layer = wrapper.find('[data-testid="annotation-layer"]').element as HTMLElement
    dispatchPointer(layer, 'pointerdown', 200, 300)
    const list = store.annotations[page.id]
    expect(list).toHaveLength(1)
    const a = list?.[0]
    expect(a?.kind).toBe('image')
    if (a?.kind === 'image') {
      // pdf click point: (200, 800-300) = (200, 500); width 100, height 50 → x = 150, y = 475
      expect(a.x).toBeCloseTo(150, 5)
      expect(a.y).toBeCloseTo(475, 5)
      expect(a.w).toBe(100)
      expect(a.h).toBe(50)
      expect(selectedAnnotationId.value).toBe(a.id)
    }
    expect(activeTool.value).toBe('select')
    expect(pendingImage.value).toBeNull()
    wrapper.unmount()
  })

  it('does nothing for the image tool when there is no pending image', () => {
    const { store, page } = setup()
    const { activeTool, pendingImage } = useAnnotationTool()
    activeTool.value = 'image'
    pendingImage.value = null
    const wrapper = mount(AnnotationLayer, {
      props: { page, viewport: fakeViewport() },
      attachTo: document.body
    })
    const layer = wrapper.find('[data-testid="annotation-layer"]').element as HTMLElement
    dispatchPointer(layer, 'pointerdown', 100, 100)
    expect(store.annotations[page.id]).toBeUndefined()
    wrapper.unmount()
  })

  describe('whiteout tool', () => {
    it('creates a whiteout annotation after a drag (left-to-right)', () => {
      const { store, page } = setup()
      const { activeTool, whiteoutFill, selectedAnnotationId } = useAnnotationTool()
      activeTool.value = 'whiteout'
      whiteoutFill.value = '#FFCC00'
      const wrapper = mount(AnnotationLayer, {
        props: { page, viewport: fakeViewport() },
        attachTo: document.body
      })
      const layer = wrapper.find('[data-testid="annotation-layer"]').element as HTMLElement
      dispatchPointer(layer, 'pointerdown', 100, 200)
      dispatchPointer(layer, 'pointermove', 200, 240)
      dispatchPointer(layer, 'pointerup', 200, 240)
      const list = store.annotations[page.id]
      expect(list).toHaveLength(1)
      const a = list?.[0]
      expect(a?.kind).toBe('whiteout')
      if (a?.kind !== 'whiteout') return
      // fakeViewport y-flip: screen (100,200)→pdf(100,600); (200,240)→pdf(200,560)
      // so PDF rect: x=100, y=560, w=100, h=40
      expect(a.x).toBeCloseTo(100, 5)
      expect(a.y).toBeCloseTo(560, 5)
      expect(a.w).toBeCloseTo(100, 5)
      expect(a.h).toBeCloseTo(40, 5)
      expect(a.fill).toBe('#FFCC00')
      expect(selectedAnnotationId.value).toBe(a.id)
      expect(activeTool.value).toBe('whiteout')
      wrapper.unmount()
    })

    it('handles a right-to-left/upward drag with a positive rectangle', () => {
      const { store, page } = setup()
      const { activeTool } = useAnnotationTool()
      activeTool.value = 'whiteout'
      const wrapper = mount(AnnotationLayer, {
        props: { page, viewport: fakeViewport() },
        attachTo: document.body
      })
      const layer = wrapper.find('[data-testid="annotation-layer"]').element as HTMLElement
      dispatchPointer(layer, 'pointerdown', 200, 240)
      dispatchPointer(layer, 'pointermove', 100, 200)
      dispatchPointer(layer, 'pointerup', 100, 200)
      const list = store.annotations[page.id]
      expect(list).toHaveLength(1)
      const a = list?.[0]
      expect(a?.kind).toBe('whiteout')
      if (a?.kind !== 'whiteout') return
      expect(a.x).toBeCloseTo(100, 5)
      expect(a.y).toBeCloseTo(560, 5)
      expect(a.w).toBeCloseTo(100, 5)
      expect(a.h).toBeCloseTo(40, 5)
      wrapper.unmount()
    })

    it('ignores sub-threshold drags (< 2pt on either axis)', () => {
      const { store, page } = setup()
      const { activeTool } = useAnnotationTool()
      activeTool.value = 'whiteout'
      const wrapper = mount(AnnotationLayer, {
        props: { page, viewport: fakeViewport() },
        attachTo: document.body
      })
      const layer = wrapper.find('[data-testid="annotation-layer"]').element as HTMLElement
      // 1pt × 1pt drag (under fakeViewport, screen 1px == 1pt)
      dispatchPointer(layer, 'pointerdown', 50, 50)
      dispatchPointer(layer, 'pointermove', 51, 51)
      dispatchPointer(layer, 'pointerup', 51, 51)
      expect(store.annotations[page.id] ?? []).toHaveLength(0)
      wrapper.unmount()
    })
  })

  it('creates a draw annotation containing an SVG path with draw tool active', () => {
    const { store, page } = setup()
    const { activeTool } = useAnnotationTool()
    activeTool.value = 'draw'
    const wrapper = mount(AnnotationLayer, {
      props: { page, viewport: fakeViewport() },
      attachTo: document.body
    })
    const layer = wrapper.find('[data-testid="annotation-layer"]').element as HTMLElement
    dispatchPointer(layer, 'pointerdown', 10, 10)
    dispatchPointer(layer, 'pointermove', 20, 20)
    dispatchPointer(layer, 'pointermove', 30, 30)
    dispatchPointer(layer, 'pointerup', 30, 30)
    const list = store.annotations[page.id]
    expect(list).toHaveLength(1)
    const a = list?.[0]
    expect(a?.kind).toBe('draw')
    if (a?.kind === 'draw') {
      expect(a.pathSvg).toMatch(/^M\d/)
      expect(a.pathSvg).toContain('L')
    }
    wrapper.unmount()
  })
})
