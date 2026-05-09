import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ImageAnnotation from './ImageAnnotation.vue'
import { useDocumentStore, type ImageAnnotation as ImageAnnotationT } from '@/stores/document'
import { useAnnotationTool } from '@/composables/useAnnotationTool'

vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:fake')
vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})

const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47])

const fakeViewport = {
  width: 612,
  height: 792,
  viewBox: [0, 0, 612, 792],
  // Identity transforms for tests (1pt = 1px), bottom-left origin in both spaces
  convertToPdfPoint: (x: number, y: number): [number, number] => [x, y],
  convertToViewportPoint: (x: number, y: number): [number, number] => [x, y]
}

const seedAnn = (overrides: Partial<ImageAnnotationT> = {}): ImageAnnotationT => ({
  id: 'img-1',
  kind: 'image',
  bytes: PNG_BYTES,
  mimeType: 'image/png',
  naturalWidth: 100,
  naturalHeight: 50,
  x: 100,
  y: 100,
  w: 100,
  h: 50,
  rotation: 0,
  ...overrides
})

const mountWith = (ann: ImageAnnotationT) =>
  mount(ImageAnnotation, {
    props: {
      pageId: 'p1',
      annotation: ann,
      viewport: fakeViewport,
      pageSize: { width: 612, height: 792 }
    }
  })

const seedStore = (ann: ImageAnnotationT) => {
  setActivePinia(createPinia())
  const store = useDocumentStore()
  store.importSource({
    bytes: new Uint8Array([0x25, 0x50, 0x44, 0x46]),
    pageCount: 1,
    fileName: 'a.pdf'
  })
  store.annotations[ann.id ? 'p1' : 'p1'] = [ann]
  // Use the page's actual id
  const pageId = store.pages[0]!.id
  store.annotations[pageId] = [ann]
  return { store, pageId }
}

describe('ImageAnnotation', () => {
  beforeEach(() => {
    const { activeTool, selectedAnnotationId } = useAnnotationTool()
    activeTool.value = 'select'
    selectedAnnotationId.value = null
  })

  it('renders an <img> at the placement rectangle', () => {
    seedStore(seedAnn())
    const w = mountWith(seedAnn())
    const root = w.get('[data-testid="image-annotation-img-1"]')
    const styleAttr = root.attributes('style') ?? ''
    expect(styleAttr).toContain('left: 100px')
    expect(styleAttr).toContain('top: 100px')
    expect(styleAttr).toContain('width: 100px')
    expect(styleAttr).toContain('height: 50px')
    expect(w.find('img').exists()).toBe(true)
    expect(w.find('img').attributes('src')).toBe('blob:fake')
  })

  it('shows resize handles only when selected', async () => {
    const { selectedAnnotationId } = useAnnotationTool()
    const { pageId } = seedStore(seedAnn())
    void pageId
    const ann = seedAnn()
    const w = mountWith(ann)
    expect(w.find(`[data-testid="image-annotation-handle-${ann.id}-se"]`).exists()).toBe(false)
    selectedAnnotationId.value = ann.id
    await w.vm.$nextTick()
    expect(w.find(`[data-testid="image-annotation-handle-${ann.id}-se"]`).exists()).toBe(true)
  })

  it('delete button removes the annotation from the store', async () => {
    const { store, pageId } = seedStore(seedAnn())
    const { selectedAnnotationId } = useAnnotationTool()
    selectedAnnotationId.value = 'img-1'
    const w = mount(ImageAnnotation, {
      props: {
        pageId,
        annotation: seedAnn(),
        viewport: fakeViewport,
        pageSize: { width: 612, height: 792 }
      }
    })
    await w.vm.$nextTick()
    await w.get('[data-testid="image-annotation-delete-img-1"]').trigger('click')
    expect(store.annotations[pageId]?.length ?? 0).toBe(0)
  })

  it('reset-to-natural button restores intrinsic dimensions, preserving center', async () => {
    const ann = seedAnn({ w: 50, h: 25, x: 100, y: 100, naturalWidth: 200, naturalHeight: 100 })
    const { store, pageId } = seedStore(ann)
    const { selectedAnnotationId } = useAnnotationTool()
    selectedAnnotationId.value = ann.id
    const w = mount(ImageAnnotation, {
      props: {
        pageId,
        annotation: ann,
        viewport: fakeViewport,
        pageSize: { width: 612, height: 792 }
      }
    })
    await w.vm.$nextTick()
    await w.get(`[data-testid="image-annotation-reset-${ann.id}"]`).trigger('click')
    const updated = store.annotations[pageId]?.[0]
    expect(updated?.kind).toBe('image')
    if (updated?.kind !== 'image') return
    expect(updated.w).toBe(200)
    expect(updated.h).toBe(100)
    expect(updated.x + updated.w / 2).toBeCloseTo(125, 5)
    expect(updated.y + updated.h / 2).toBeCloseTo(112.5, 5)
  })

  it('drag updates the annotation position', async () => {
    const ann = seedAnn()
    const { store, pageId } = seedStore(ann)
    const { selectedAnnotationId } = useAnnotationTool()
    selectedAnnotationId.value = ann.id
    const w = mount(ImageAnnotation, {
      props: {
        pageId,
        annotation: ann,
        viewport: fakeViewport,
        pageSize: { width: 612, height: 792 }
      }
    })
    const root = w.get(`[data-testid="image-annotation-${ann.id}"]`)
    await root.trigger('pointerdown', { button: 0, clientX: 200, clientY: 200 })
    await root.trigger('pointermove', { clientX: 230, clientY: 215 })
    await root.trigger('pointerup', { clientX: 230, clientY: 215 })
    const updated = store.annotations[pageId]?.[0]
    expect(updated?.kind).toBe('image')
    if (updated?.kind !== 'image') return
    expect(updated.x).toBeCloseTo(130, 5)
    expect(updated.y).toBeCloseTo(115, 5)
  })

  it('east-handle drag changes width only', async () => {
    const ann = seedAnn()
    const { store, pageId } = seedStore(ann)
    const { selectedAnnotationId } = useAnnotationTool()
    selectedAnnotationId.value = ann.id
    const w = mount(ImageAnnotation, {
      props: {
        pageId,
        annotation: ann,
        viewport: fakeViewport,
        pageSize: { width: 612, height: 792 }
      }
    })
    await w.vm.$nextTick()
    const handle = w.get(`[data-testid="image-annotation-handle-${ann.id}-e"]`)
    await handle.trigger('pointerdown', { button: 0, clientX: 200, clientY: 125 })
    await handle.trigger('pointermove', { clientX: 230, clientY: 125 })
    await handle.trigger('pointerup', { clientX: 230, clientY: 125 })
    const updated = store.annotations[pageId]?.[0]
    if (updated?.kind !== 'image') throw new Error('expected image')
    expect(updated.w).toBeCloseTo(130, 5)
    expect(updated.h).toBe(50)
  })

  it('SE-corner drag preserves aspect ratio by default', async () => {
    const ann = seedAnn({ w: 200, h: 100 })
    const { store, pageId } = seedStore(ann)
    const { selectedAnnotationId } = useAnnotationTool()
    selectedAnnotationId.value = ann.id
    const w = mount(ImageAnnotation, {
      props: {
        pageId,
        annotation: ann,
        viewport: fakeViewport,
        pageSize: { width: 612, height: 792 }
      }
    })
    await w.vm.$nextTick()
    const handle = w.get(`[data-testid="image-annotation-handle-${ann.id}-se"]`)
    await handle.trigger('pointerdown', { button: 0, clientX: 300, clientY: 200, shiftKey: false })
    await handle.trigger('pointermove', { clientX: 400, clientY: 200, shiftKey: false })
    await handle.trigger('pointerup', { clientX: 400, clientY: 200, shiftKey: false })
    const updated = store.annotations[pageId]?.[0]
    if (updated?.kind !== 'image') throw new Error('expected image')
    expect(updated.w / updated.h).toBeCloseTo(2, 5)
  })

  it('SE-corner drag with Shift breaks the aspect lock', async () => {
    const ann = seedAnn({ w: 200, h: 100 })
    const { store, pageId } = seedStore(ann)
    const { selectedAnnotationId } = useAnnotationTool()
    selectedAnnotationId.value = ann.id
    const w = mount(ImageAnnotation, {
      props: {
        pageId,
        annotation: ann,
        viewport: fakeViewport,
        pageSize: { width: 612, height: 792 }
      }
    })
    await w.vm.$nextTick()
    const handle = w.get(`[data-testid="image-annotation-handle-${ann.id}-se"]`)
    await handle.trigger('pointerdown', { button: 0, clientX: 300, clientY: 200 })
    await handle.trigger('pointermove', { clientX: 350, clientY: 250, shiftKey: true })
    await handle.trigger('pointerup', { clientX: 350, clientY: 250, shiftKey: true })
    const updated = store.annotations[pageId]?.[0]
    if (updated?.kind !== 'image') throw new Error('expected image')
    expect(updated.w).toBeCloseTo(250, 5)
    expect(updated.h).toBeCloseTo(50, 5)
  })
})
