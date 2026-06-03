import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import WhiteoutAnnotation from './WhiteoutAnnotation.vue'
import {
  useDocumentStore,
  type WhiteoutAnnotation as WhiteoutAnnotationT
} from '@/stores/document'
import { useAnnotationTool } from '@/composables/useAnnotationTool'

const fakeViewport = {
  width: 612,
  height: 792,
  viewBox: [0, 0, 612, 792],
  convertToPdfPoint: (x: number, y: number): [number, number] => [x, y],
  convertToViewportPoint: (x: number, y: number): [number, number] => [x, y]
}

const seedAnn = (overrides: Partial<WhiteoutAnnotationT> = {}): WhiteoutAnnotationT => ({
  id: 'w-1',
  kind: 'whiteout',
  x: 100,
  y: 100,
  w: 200,
  h: 100,
  fill: '#FFFFFF',
  ...overrides
})

const seedStore = (ann: WhiteoutAnnotationT) => {
  setActivePinia(createPinia())
  const store = useDocumentStore()
  store.importSource({
    bytes: new Uint8Array([0x25, 0x50, 0x44, 0x46]),
    pageCount: 1,
    fileName: 'a.pdf'
  })
  const pageId = store.pages[0]!.id
  store.annotations[pageId] = [ann]
  return { store, pageId }
}

const mountWith = (ann: WhiteoutAnnotationT, pageId: string) =>
  mount(WhiteoutAnnotation, {
    props: {
      pageId,
      annotation: ann,
      viewport: fakeViewport
    }
  })

describe('WhiteoutAnnotation', () => {
  beforeEach(() => {
    const { activeTool, selectedAnnotationId } = useAnnotationTool()
    activeTool.value = 'select'
    selectedAnnotationId.value = null
  })

  it('renders a fill rectangle at the placement rectangle with the stored color', () => {
    const ann = seedAnn({ fill: '#FFCC00' })
    const { pageId } = seedStore(ann)
    const w = mountWith(ann, pageId)
    const root = w.get(`[data-testid="whiteout-annotation-${ann.id}"]`)
    const styleAttr = root.attributes('style') ?? ''
    expect(styleAttr).toContain('left: 100px')
    expect(styleAttr).toContain('top: 100px')
    expect(styleAttr).toContain('width: 200px')
    expect(styleAttr).toContain('height: 100px')
    // Background uses the stored fill (browsers normalize to lowercase + rgb form sometimes;
    // accept either #ffcc00 or rgb(255, 204, 0))
    expect(styleAttr.toLowerCase()).toMatch(/#ffcc00|rgb\(\s*255,\s*204,\s*0\s*\)/)
  })

  it('shows resize handles only when selected', async () => {
    const { selectedAnnotationId } = useAnnotationTool()
    const ann = seedAnn()
    const { pageId } = seedStore(ann)
    const w = mountWith(ann, pageId)
    expect(w.find(`[data-testid="whiteout-annotation-handle-${ann.id}-se"]`).exists()).toBe(false)
    selectedAnnotationId.value = ann.id
    await w.vm.$nextTick()
    expect(w.find(`[data-testid="whiteout-annotation-handle-${ann.id}-se"]`).exists()).toBe(true)
  })

  it('delete button removes the annotation from the store', async () => {
    const ann = seedAnn()
    const { store, pageId } = seedStore(ann)
    const { selectedAnnotationId } = useAnnotationTool()
    selectedAnnotationId.value = ann.id
    const w = mountWith(ann, pageId)
    await w.vm.$nextTick()
    await w.get(`[data-testid="whiteout-annotation-delete-${ann.id}"]`).trigger('click')
    expect(store.annotations[pageId]?.length ?? 0).toBe(0)
  })

  it('drag updates the annotation position', async () => {
    const ann = seedAnn()
    const { store, pageId } = seedStore(ann)
    const { selectedAnnotationId } = useAnnotationTool()
    selectedAnnotationId.value = ann.id
    const w = mountWith(ann, pageId)
    const root = w.get(`[data-testid="whiteout-annotation-${ann.id}"]`)
    await root.trigger('pointerdown', { button: 0, clientX: 200, clientY: 200 })
    await root.trigger('pointermove', { clientX: 230, clientY: 215 })
    await root.trigger('pointerup', { clientX: 230, clientY: 215 })
    const updated = store.annotations[pageId]?.[0]
    expect(updated?.kind).toBe('whiteout')
    if (updated?.kind !== 'whiteout') return
    expect(updated.x).toBeCloseTo(130, 5)
    expect(updated.y).toBeCloseTo(115, 5)
  })

  it('east-handle drag changes width only', async () => {
    const ann = seedAnn()
    const { store, pageId } = seedStore(ann)
    const { selectedAnnotationId } = useAnnotationTool()
    selectedAnnotationId.value = ann.id
    const w = mountWith(ann, pageId)
    await w.vm.$nextTick()
    const handle = w.get(`[data-testid="whiteout-annotation-handle-${ann.id}-e"]`)
    await handle.trigger('pointerdown', { button: 0, clientX: 300, clientY: 150 })
    await handle.trigger('pointermove', { clientX: 350, clientY: 150 })
    await handle.trigger('pointerup', { clientX: 350, clientY: 150 })
    const updated = store.annotations[pageId]?.[0]
    if (updated?.kind !== 'whiteout') throw new Error('expected whiteout')
    expect(updated.w).toBeCloseTo(250, 5)
    expect(updated.h).toBe(100)
  })

  it('SE-corner drag resizes both axes independently (no aspect lock)', async () => {
    const ann = seedAnn({ w: 200, h: 100 })
    const { store, pageId } = seedStore(ann)
    const { selectedAnnotationId } = useAnnotationTool()
    selectedAnnotationId.value = ann.id
    const w = mountWith(ann, pageId)
    await w.vm.$nextTick()
    const handle = w.get(`[data-testid="whiteout-annotation-handle-${ann.id}-se"]`)
    await handle.trigger('pointerdown', { button: 0, clientX: 300, clientY: 200 })
    await handle.trigger('pointermove', { clientX: 350, clientY: 250 })
    await handle.trigger('pointerup', { clientX: 350, clientY: 250 })
    const updated = store.annotations[pageId]?.[0]
    if (updated?.kind !== 'whiteout') throw new Error('expected whiteout')
    expect(updated.w).toBeCloseTo(250, 5)
    expect(updated.h).toBeCloseTo(50, 5)
  })

  it('clicking selects the annotation in select mode', async () => {
    const ann = seedAnn()
    const { pageId } = seedStore(ann)
    const { selectedAnnotationId } = useAnnotationTool()
    const w = mountWith(ann, pageId)
    expect(selectedAnnotationId.value).toBeNull()
    await w.get(`[data-testid="whiteout-annotation-${ann.id}"]`).trigger('click')
    expect(selectedAnnotationId.value).toBe(ann.id)
  })
})
