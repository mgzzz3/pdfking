import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

export type PdfSource = {
  bytes: Uint8Array
  pageCount: number
  fileName: string
}

export type Rotation = 0 | 90 | 180 | 270

export type PageRef = {
  id: string
  sourceIndex: number
  sourcePageIndex: number
  rotation: Rotation
}

export type TextAnnotation = {
  id: string
  kind: 'text'
  x: number
  y: number
  text: string
  fontSize: number
  color: string
}

export type HighlightAnnotation = {
  id: string
  kind: 'highlight'
  x: number
  y: number
  w: number
  h: number
  color: string
  opacity: number
}

export type DrawAnnotation = {
  id: string
  kind: 'draw'
  pathSvg: string
  color: string
  strokeWidth: number
}

export type ImageMimeType = 'image/png' | 'image/jpeg'

export type ImageAnnotation = {
  id: string
  kind: 'image'
  bytes: Uint8Array
  mimeType: ImageMimeType
  naturalWidth: number
  naturalHeight: number
  x: number
  y: number
  w: number
  h: number
  rotation: number
}

export type WhiteoutAnnotation = {
  id: string
  kind: 'whiteout'
  x: number
  y: number
  w: number
  h: number
  fill: string
}

export type Annotation =
  | TextAnnotation
  | HighlightAnnotation
  | DrawAnnotation
  | ImageAnnotation
  | WhiteoutAnnotation

export type AnnotationDraft =
  | Omit<TextAnnotation, 'id'>
  | Omit<HighlightAnnotation, 'id'>
  | Omit<DrawAnnotation, 'id'>
  | Omit<ImageAnnotation, 'id'>
  | Omit<WhiteoutAnnotation, 'id'>

type Op =
  | { kind: 'rotate'; pageId: string; prev: Rotation; next: Rotation }
  | { kind: 'move'; pageId: string; fromIndex: number; toIndex: number }
  | {
      kind: 'delete'
      pageRef: PageRef
      annotations: Annotation[]
      originalIndex: number
      prevActive: string | null
      newActive: string | null
    }
  | { kind: 'addAnnotation'; pageId: string; annotation: Annotation }
  | { kind: 'removeAnnotation'; pageId: string; annotation: Annotation; index: number }

const NEXT_ROTATION: Record<Rotation, Rotation> = { 0: 90, 90: 180, 180: 270, 270: 0 }

let idCounter = 0
const newId = (prefix: string): string => `${prefix}-${++idCounter}-${Date.now().toString(36)}`

export const useDocumentStore = defineStore('document', () => {
  const sources = ref<PdfSource[]>([])
  const pages = ref<PageRef[]>([])
  const annotations = ref<Record<string, Annotation[]>>({})
  const activePageId = ref<string | null>(null)
  const past = ref<Op[]>([])
  const future = ref<Op[]>([])

  const canUndo = computed(() => past.value.length > 0)
  const canRedo = computed(() => future.value.length > 0)
  const isEmpty = computed(() => sources.value.length === 0)

  const recordOp = (op: Op) => {
    past.value.push(op)
    future.value = []
  }

  const importSource = (source: PdfSource) => {
    const sourceIndex = sources.value.length
    sources.value.push(source)
    const newPages: PageRef[] = []
    for (let i = 0; i < source.pageCount; i++) {
      newPages.push({
        id: newId('p'),
        sourceIndex,
        sourcePageIndex: i,
        rotation: 0
      })
    }
    pages.value.push(...newPages)
    if (activePageId.value === null && newPages[0]) {
      activePageId.value = newPages[0].id
    }
  }

  const appendSources = (newSources: PdfSource[]) => {
    for (const s of newSources) importSource(s)
  }

  const reset = () => {
    sources.value = []
    pages.value = []
    annotations.value = {}
    activePageId.value = null
    past.value = []
    future.value = []
  }

  const rotatePage = (pageId: string) => {
    const page = pages.value.find((p) => p.id === pageId)
    if (!page) return
    const prev = page.rotation
    const next = NEXT_ROTATION[prev]
    page.rotation = next
    recordOp({ kind: 'rotate', pageId, prev, next })
  }

  const movePage = (pageId: string, toIndex: number) => {
    const fromIndex = pages.value.findIndex((p) => p.id === pageId)
    if (fromIndex < 0) return
    const clampedTo = Math.max(0, Math.min(toIndex, pages.value.length - 1))
    if (clampedTo === fromIndex) return
    const [page] = pages.value.splice(fromIndex, 1)
    if (!page) return
    pages.value.splice(clampedTo, 0, page)
    recordOp({ kind: 'move', pageId, fromIndex, toIndex: clampedTo })
  }

  const deletePage = (pageId: string) => {
    if (pages.value.length <= 1) return
    const idx = pages.value.findIndex((p) => p.id === pageId)
    if (idx < 0) return
    const [pageRef] = pages.value.splice(idx, 1)
    if (!pageRef) return
    const pageAnnotations = annotations.value[pageId] ?? []
    delete annotations.value[pageId]
    const prevActive = activePageId.value
    let newActive = prevActive
    if (prevActive === pageId) {
      const fallback = pages.value[idx] ?? pages.value[idx - 1] ?? null
      newActive = fallback?.id ?? null
      activePageId.value = newActive
    }
    recordOp({
      kind: 'delete',
      pageRef,
      annotations: pageAnnotations,
      originalIndex: idx,
      prevActive,
      newActive
    })
  }

  const addAnnotation = (pageId: string, annotation: AnnotationDraft) => {
    const fullAnnotation = { ...annotation, id: newId('a') } as Annotation
    const list = annotations.value[pageId] ?? []
    annotations.value[pageId] = [...list, fullAnnotation]
    recordOp({ kind: 'addAnnotation', pageId, annotation: fullAnnotation })
  }

  const removeAnnotation = (pageId: string, annotationId: string) => {
    const list = annotations.value[pageId]
    if (!list) return
    const idx = list.findIndex((a) => a.id === annotationId)
    if (idx < 0) return
    const annotation = list[idx]
    if (!annotation) return
    annotations.value[pageId] = [...list.slice(0, idx), ...list.slice(idx + 1)]
    recordOp({ kind: 'removeAnnotation', pageId, annotation, index: idx })
  }

  const updateAnnotation = (pageId: string, annotationId: string, patch: Partial<Annotation>) => {
    const list = annotations.value[pageId]
    if (!list) return
    const idx = list.findIndex((a) => a.id === annotationId)
    if (idx < 0) return
    const prev = list[idx]
    if (!prev) return
    const next = { ...prev, ...patch } as Annotation
    annotations.value[pageId] = [...list.slice(0, idx), next, ...list.slice(idx + 1)]
    // Treated as remove+add for undo simplicity. Replace with a dedicated op if undo granularity matters later.
    recordOp({ kind: 'removeAnnotation', pageId, annotation: prev, index: idx })
    recordOp({ kind: 'addAnnotation', pageId, annotation: next })
  }

  const setActivePage = (pageId: string) => {
    if (pages.value.some((p) => p.id === pageId)) {
      activePageId.value = pageId
    }
  }

  const applyOp = (op: Op) => {
    switch (op.kind) {
      case 'rotate': {
        const page = pages.value.find((p) => p.id === op.pageId)
        if (page) page.rotation = op.next
        return
      }
      case 'move': {
        const idx = pages.value.findIndex((p) => p.id === op.pageId)
        if (idx < 0) return
        const [page] = pages.value.splice(idx, 1)
        if (!page) return
        pages.value.splice(op.toIndex, 0, page)
        return
      }
      case 'delete': {
        const idx = pages.value.findIndex((p) => p.id === op.pageRef.id)
        if (idx >= 0) pages.value.splice(idx, 1)
        delete annotations.value[op.pageRef.id]
        if (op.newActive !== undefined) activePageId.value = op.newActive
        return
      }
      case 'addAnnotation': {
        const list = annotations.value[op.pageId] ?? []
        annotations.value[op.pageId] = [...list, op.annotation]
        return
      }
      case 'removeAnnotation': {
        const list = annotations.value[op.pageId] ?? []
        annotations.value[op.pageId] = list.filter((a) => a.id !== op.annotation.id)
        return
      }
    }
  }

  const revertOp = (op: Op) => {
    switch (op.kind) {
      case 'rotate': {
        const page = pages.value.find((p) => p.id === op.pageId)
        if (page) page.rotation = op.prev
        return
      }
      case 'move': {
        const idx = pages.value.findIndex((p) => p.id === op.pageId)
        if (idx < 0) return
        const [page] = pages.value.splice(idx, 1)
        if (!page) return
        pages.value.splice(op.fromIndex, 0, page)
        return
      }
      case 'delete': {
        pages.value.splice(op.originalIndex, 0, op.pageRef)
        if (op.annotations.length > 0) {
          annotations.value[op.pageRef.id] = [...op.annotations]
        }
        activePageId.value = op.prevActive
        return
      }
      case 'addAnnotation': {
        const list = annotations.value[op.pageId] ?? []
        annotations.value[op.pageId] = list.filter((a) => a.id !== op.annotation.id)
        return
      }
      case 'removeAnnotation': {
        const list = annotations.value[op.pageId] ?? []
        const next = [...list]
        next.splice(op.index, 0, op.annotation)
        annotations.value[op.pageId] = next
        return
      }
    }
  }

  const undo = () => {
    const op = past.value.pop()
    if (!op) return
    revertOp(op)
    future.value.push(op)
  }

  const redo = () => {
    const op = future.value.pop()
    if (!op) return
    applyOp(op)
    past.value.push(op)
  }

  return {
    sources,
    pages,
    annotations,
    activePageId,
    canUndo,
    canRedo,
    isEmpty,
    importSource,
    appendSources,
    reset,
    rotatePage,
    movePage,
    deletePage,
    addAnnotation,
    removeAnnotation,
    updateAnnotation,
    setActivePage,
    undo,
    redo
  }
})
