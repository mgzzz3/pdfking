import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  useDocumentStore,
  type ImageAnnotation,
  type PdfSource,
  type TextAnnotation,
  type WhiteoutAnnotation
} from './document'

const fakeSource = (pageCount = 3, fileName = 'a.pdf'): PdfSource => ({
  bytes: new Uint8Array([0x25, 0x50, 0x44, 0x46]),
  pageCount,
  fileName
})

const text = (overrides: Partial<TextAnnotation> = {}): Omit<TextAnnotation, 'id'> => ({
  kind: 'text',
  x: 10,
  y: 20,
  text: 'hi',
  fontSize: 12,
  color: '#000000',
  ...overrides
})

const image = (
  overrides: Partial<ImageAnnotation> = {}
): Omit<ImageAnnotation, 'id'> => ({
  kind: 'image',
  bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47]),
  mimeType: 'image/png',
  naturalWidth: 200,
  naturalHeight: 100,
  x: 50,
  y: 60,
  w: 200,
  h: 100,
  rotation: 0,
  ...overrides
})

const whiteout = (
  overrides: Partial<WhiteoutAnnotation> = {}
): Omit<WhiteoutAnnotation, 'id'> => ({
  kind: 'whiteout',
  x: 100,
  y: 200,
  w: 80,
  h: 14,
  fill: '#FFFFFF',
  ...overrides
})

describe('useDocumentStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  describe('importSource', () => {
    it('adds a source and creates one PageRef per page', () => {
      const store = useDocumentStore()
      store.importSource(fakeSource(3))
      expect(store.sources).toHaveLength(1)
      expect(store.pages).toHaveLength(3)
      expect(store.pages[0]?.sourceIndex).toBe(0)
      expect(store.pages[0]?.sourcePageIndex).toBe(0)
      expect(store.pages[2]?.sourcePageIndex).toBe(2)
      expect(store.pages.every((p) => p.rotation === 0)).toBe(true)
    })

    it('selects first page as active when first imported', () => {
      const store = useDocumentStore()
      store.importSource(fakeSource(3))
      expect(store.activePageId).toBe(store.pages[0]?.id)
    })

    it('does not change active page on subsequent appends', () => {
      const store = useDocumentStore()
      store.importSource(fakeSource(3))
      const firstActive = store.activePageId
      store.appendSources([fakeSource(2, 'b.pdf')])
      expect(store.activePageId).toBe(firstActive)
      expect(store.pages).toHaveLength(5)
      expect(store.pages[3]?.sourceIndex).toBe(1)
    })
  })

  describe('rotatePage', () => {
    it('increments rotation by 90°', () => {
      const store = useDocumentStore()
      store.importSource(fakeSource(3))
      const id = store.pages[0]!.id
      store.rotatePage(id)
      expect(store.pages[0]?.rotation).toBe(90)
    })

    it('wraps from 270° back to 0°', () => {
      const store = useDocumentStore()
      store.importSource(fakeSource(1))
      const id = store.pages[0]!.id
      store.rotatePage(id)
      store.rotatePage(id)
      store.rotatePage(id)
      store.rotatePage(id)
      expect(store.pages[0]?.rotation).toBe(0)
    })
  })

  describe('movePage', () => {
    it('moves a page to a new index', () => {
      const store = useDocumentStore()
      store.importSource(fakeSource(3))
      const ids = store.pages.map((p) => p.id)
      store.movePage(ids[0]!, 2)
      expect(store.pages.map((p) => p.id)).toEqual([ids[1], ids[2], ids[0]])
    })

    it('is a no-op if dropped at original position', () => {
      const store = useDocumentStore()
      store.importSource(fakeSource(3))
      const before = store.pages.map((p) => p.id)
      store.movePage(before[0]!, 0)
      expect(store.pages.map((p) => p.id)).toEqual(before)
      expect(store.canUndo).toBe(false)
    })
  })

  describe('deletePage', () => {
    it('removes the page and its annotations', () => {
      const store = useDocumentStore()
      store.importSource(fakeSource(3))
      const id = store.pages[1]!.id
      store.addAnnotation(id, text())
      store.deletePage(id)
      expect(store.pages).toHaveLength(2)
      expect(store.pages.find((p) => p.id === id)).toBeUndefined()
      expect(store.annotations[id]).toBeUndefined()
    })

    it('selects the next page when the active page is deleted', () => {
      const store = useDocumentStore()
      store.importSource(fakeSource(3))
      const ids = store.pages.map((p) => p.id)
      store.setActivePage(ids[1]!)
      store.deletePage(ids[1]!)
      expect(store.activePageId).toBe(ids[2])
    })

    it('selects the previous page when the last page (active) is deleted', () => {
      const store = useDocumentStore()
      store.importSource(fakeSource(3))
      const ids = store.pages.map((p) => p.id)
      store.setActivePage(ids[2]!)
      store.deletePage(ids[2]!)
      expect(store.activePageId).toBe(ids[1])
    })

    it('is a no-op when only one page remains', () => {
      const store = useDocumentStore()
      store.importSource(fakeSource(1))
      const id = store.pages[0]!.id
      store.deletePage(id)
      expect(store.pages).toHaveLength(1)
      expect(store.canUndo).toBe(false)
    })
  })

  describe('addAnnotation', () => {
    it('appends an annotation to the page list with a generated id', () => {
      const store = useDocumentStore()
      store.importSource(fakeSource(1))
      const id = store.pages[0]!.id
      store.addAnnotation(id, text({ text: 'hello' }))
      expect(store.annotations[id]).toHaveLength(1)
      expect(store.annotations[id]?.[0]?.kind).toBe('text')
      expect(store.annotations[id]?.[0]?.id).toBeTruthy()
    })
  })

  describe('image annotations', () => {
    it('stores image bytes, MIME, intrinsic size, and placement rect', () => {
      const store = useDocumentStore()
      store.importSource(fakeSource(1))
      const id = store.pages[0]!.id
      store.addAnnotation(id, image({ x: 12, y: 34, w: 100, h: 50 }))
      const ann = store.annotations[id]?.[0]
      expect(ann?.kind).toBe('image')
      if (ann?.kind !== 'image') return
      expect(ann.bytes).toBeInstanceOf(Uint8Array)
      expect(ann.mimeType).toBe('image/png')
      expect(ann.naturalWidth).toBe(200)
      expect(ann.naturalHeight).toBe(100)
      expect(ann.x).toBe(12)
      expect(ann.y).toBe(34)
      expect(ann.w).toBe(100)
      expect(ann.h).toBe(50)
      expect(ann.rotation).toBe(0)
    })

    it('round-trips an image annotation through undo/redo with bytes intact', () => {
      const store = useDocumentStore()
      store.importSource(fakeSource(1))
      const id = store.pages[0]!.id
      const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
      store.addAnnotation(id, image({ bytes }))
      const annId = store.annotations[id]![0]!.id
      store.removeAnnotation(id, annId)
      expect(store.annotations[id]?.length ?? 0).toBe(0)
      store.undo()
      const restored = store.annotations[id]?.[0]
      expect(restored?.kind).toBe('image')
      if (restored?.kind !== 'image') return
      expect(restored.bytes).toBe(bytes)
      expect(restored.mimeType).toBe('image/png')
    })

    it('preserves image annotations across page reorder', () => {
      const store = useDocumentStore()
      store.importSource(fakeSource(3))
      const ids = store.pages.map((p) => p.id)
      store.addAnnotation(ids[0]!, image())
      store.movePage(ids[0]!, 2)
      expect(store.annotations[ids[0]!]).toHaveLength(1)
      expect(store.annotations[ids[0]!]?.[0]?.kind).toBe('image')
    })

    it('removes image annotations when their page is deleted', () => {
      const store = useDocumentStore()
      store.importSource(fakeSource(2))
      const id = store.pages[0]!.id
      store.addAnnotation(id, image())
      store.deletePage(id)
      expect(store.annotations[id]).toBeUndefined()
    })
  })

  describe('whiteout annotations', () => {
    it('stores fill color and placement rect', () => {
      const store = useDocumentStore()
      store.importSource(fakeSource(1))
      const id = store.pages[0]!.id
      store.addAnnotation(id, whiteout({ x: 12, y: 34, w: 80, h: 14, fill: '#FFCC00' }))
      const ann = store.annotations[id]?.[0]
      expect(ann?.kind).toBe('whiteout')
      if (ann?.kind !== 'whiteout') return
      expect(ann.x).toBe(12)
      expect(ann.y).toBe(34)
      expect(ann.w).toBe(80)
      expect(ann.h).toBe(14)
      expect(ann.fill).toBe('#FFCC00')
    })

    it('round-trips a whiteout through undo/redo with fill and rect intact', () => {
      const store = useDocumentStore()
      store.importSource(fakeSource(1))
      const id = store.pages[0]!.id
      store.addAnnotation(id, whiteout({ fill: '#F0E68C', x: 5, y: 6, w: 7, h: 8 }))
      const annId = store.annotations[id]![0]!.id
      store.removeAnnotation(id, annId)
      expect(store.annotations[id]?.length ?? 0).toBe(0)
      store.undo()
      const restored = store.annotations[id]?.[0]
      expect(restored?.kind).toBe('whiteout')
      if (restored?.kind !== 'whiteout') return
      expect(restored.fill).toBe('#F0E68C')
      expect(restored.x).toBe(5)
      expect(restored.y).toBe(6)
      expect(restored.w).toBe(7)
      expect(restored.h).toBe(8)
    })

    it('preserves whiteouts across page reorder', () => {
      const store = useDocumentStore()
      store.importSource(fakeSource(3))
      const ids = store.pages.map((p) => p.id)
      store.addAnnotation(ids[0]!, whiteout())
      store.movePage(ids[0]!, 2)
      expect(store.annotations[ids[0]!]).toHaveLength(1)
      expect(store.annotations[ids[0]!]?.[0]?.kind).toBe('whiteout')
    })

    it('removes whiteouts when their page is deleted', () => {
      const store = useDocumentStore()
      store.importSource(fakeSource(2))
      const id = store.pages[0]!.id
      store.addAnnotation(id, whiteout())
      store.deletePage(id)
      expect(store.annotations[id]).toBeUndefined()
    })

    it('redo replays an added whiteout', () => {
      const store = useDocumentStore()
      store.importSource(fakeSource(1))
      const id = store.pages[0]!.id
      store.addAnnotation(id, whiteout({ fill: '#123456' }))
      store.undo()
      expect(store.annotations[id]?.length ?? 0).toBe(0)
      store.redo()
      const restored = store.annotations[id]?.[0]
      expect(restored?.kind).toBe('whiteout')
      if (restored?.kind !== 'whiteout') return
      expect(restored.fill).toBe('#123456')
    })
  })

  describe('undo / redo', () => {
    it('round-trips rotate', () => {
      const store = useDocumentStore()
      store.importSource(fakeSource(1))
      const id = store.pages[0]!.id
      store.rotatePage(id)
      store.undo()
      expect(store.pages[0]?.rotation).toBe(0)
      store.redo()
      expect(store.pages[0]?.rotation).toBe(90)
    })

    it('round-trips reorder', () => {
      const store = useDocumentStore()
      store.importSource(fakeSource(3))
      const ids = store.pages.map((p) => p.id)
      store.movePage(ids[0]!, 2)
      store.undo()
      expect(store.pages.map((p) => p.id)).toEqual(ids)
    })

    it('round-trips delete and restores its annotations', () => {
      const store = useDocumentStore()
      store.importSource(fakeSource(3))
      const id = store.pages[1]!.id
      store.addAnnotation(id, text({ text: 'note' }))
      store.deletePage(id)
      store.undo()
      expect(store.pages).toHaveLength(3)
      expect(store.pages[1]?.id).toBe(id)
      expect(store.annotations[id]).toHaveLength(1)
    })

    it('round-trips addAnnotation', () => {
      const store = useDocumentStore()
      store.importSource(fakeSource(1))
      const id = store.pages[0]!.id
      store.addAnnotation(id, text())
      store.undo()
      expect(store.annotations[id]?.length ?? 0).toBe(0)
      store.redo()
      expect(store.annotations[id]).toHaveLength(1)
    })

    it('discards the redo stack on a new operation', () => {
      const store = useDocumentStore()
      store.importSource(fakeSource(2))
      const id = store.pages[0]!.id
      store.rotatePage(id)
      store.undo()
      expect(store.canRedo).toBe(true)
      store.rotatePage(id)
      expect(store.canRedo).toBe(false)
    })
  })
})
