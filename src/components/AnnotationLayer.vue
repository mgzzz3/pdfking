<script setup lang="ts">
import { computed, ref } from 'vue'
import { useAnnotationTool } from '@/composables/useAnnotationTool'
import { computeImagePlacement } from '@/composables/imagePlacement'
import {
  useDocumentStore,
  type DrawAnnotation as DrawAnnotationT,
  type HighlightAnnotation as HighlightAnnotationT,
  type ImageAnnotation as ImageAnnotationT,
  type PageRef,
  type TextAnnotation as TextAnnotationT,
  type WhiteoutAnnotation as WhiteoutAnnotationT
} from '@/stores/document'
import TextAnnotation from './TextAnnotation.vue'
import HighlightAnnotation from './HighlightAnnotation.vue'
import DrawAnnotation from './DrawAnnotation.vue'
import ImageAnnotation from './ImageAnnotation.vue'
import WhiteoutAnnotation from './WhiteoutAnnotation.vue'

export type ViewportLike = {
  width: number
  height: number
  viewBox: number[]
  convertToPdfPoint: (x: number, y: number) => [number, number]
  convertToViewportPoint: (x: number, y: number) => [number, number]
}

const props = defineProps<{
  page: PageRef
  viewport: ViewportLike
}>()

const store = useDocumentStore()
const {
  activeTool,
  color,
  strokeWidth,
  fontSize,
  highlightOpacity,
  pendingImage,
  selectedAnnotationId,
  whiteoutFill
} = useAnnotationTool()

const layerRef = ref<HTMLDivElement | null>(null)

const annotations = computed(() => store.annotations[props.page.id] ?? [])
const textAnnotations = computed(
  () => annotations.value.filter((a): a is TextAnnotationT => a.kind === 'text')
)
const highlightAnnotations = computed(
  () => annotations.value.filter((a): a is HighlightAnnotationT => a.kind === 'highlight')
)
const drawAnnotations = computed(
  () => annotations.value.filter((a): a is DrawAnnotationT => a.kind === 'draw')
)
const imageAnnotations = computed(
  () => annotations.value.filter((a): a is ImageAnnotationT => a.kind === 'image')
)
const whiteoutAnnotations = computed(
  () => annotations.value.filter((a): a is WhiteoutAnnotationT => a.kind === 'whiteout')
)

const pageSize = computed(() => {
  const vb = props.viewport.viewBox
  return {
    width: (vb?.[2] ?? 0) - (vb?.[0] ?? 0),
    height: (vb?.[3] ?? 0) - (vb?.[1] ?? 0)
  }
})

const pointerCursor = computed<string | undefined>(() => {
  if (activeTool.value === 'image' && pendingImage.value) return 'copy'
  return undefined
})

const dragRect = ref<{ x: number; y: number; w: number; h: number } | null>(null)
const drawPoints = ref<Array<[number, number]>>([])

const localCoords = (event: PointerEvent): [number, number] => {
  const el = layerRef.value
  if (!el) return [0, 0]
  const rect = el.getBoundingClientRect()
  return [event.clientX - rect.left, event.clientY - rect.top]
}

const isInteractive = computed(() => activeTool.value !== 'select')

const onPointerDown = (event: PointerEvent) => {
  if (activeTool.value === 'select') return
  if (event.button !== 0) return
  event.preventDefault()
  const [lx, ly] = localCoords(event)

  if (activeTool.value === 'text') {
    const [pdfX, pdfY] = props.viewport.convertToPdfPoint(lx, ly)
    store.addAnnotation(props.page.id, {
      kind: 'text',
      x: pdfX,
      y: pdfY,
      text: '',
      fontSize: fontSize.value,
      color: color.value
    })
    return
  }

  if (activeTool.value === 'highlight' || activeTool.value === 'whiteout') {
    dragRect.value = { x: lx, y: ly, w: 0, h: 0 }
    layerRef.value?.setPointerCapture?.(event.pointerId)
    return
  }

  if (activeTool.value === 'draw') {
    drawPoints.value = [[lx, ly]]
    layerRef.value?.setPointerCapture?.(event.pointerId)
    return
  }

  if (activeTool.value === 'image') {
    const payload = pendingImage.value
    if (!payload) return
    const [pdfX, pdfY] = props.viewport.convertToPdfPoint(lx, ly)
    const rect = computeImagePlacement(
      pdfX,
      pdfY,
      { width: payload.naturalWidth, height: payload.naturalHeight },
      pageSize.value
    )
    store.addAnnotation(props.page.id, {
      kind: 'image',
      bytes: payload.bytes,
      mimeType: payload.mimeType,
      naturalWidth: payload.naturalWidth,
      naturalHeight: payload.naturalHeight,
      x: rect.x,
      y: rect.y,
      w: rect.w,
      h: rect.h,
      rotation: 0
    })
    const list = store.annotations[props.page.id] ?? []
    const created = list[list.length - 1]
    selectedAnnotationId.value = created?.id ?? null
    pendingImage.value = null
    activeTool.value = 'select'
    return
  }
}

const onPointerMove = (event: PointerEvent) => {
  if (dragRect.value) {
    const [lx, ly] = localCoords(event)
    dragRect.value = {
      x: dragRect.value.x,
      y: dragRect.value.y,
      w: lx - dragRect.value.x,
      h: ly - dragRect.value.y
    }
    return
  }
  if (drawPoints.value.length > 0) {
    const [lx, ly] = localCoords(event)
    drawPoints.value.push([lx, ly])
  }
}

const onPointerUp = (event: PointerEvent) => {
  if (dragRect.value) {
    let { x, y, w, h } = dragRect.value
    if (w < 0) {
      x += w
      w = -w
    }
    if (h < 0) {
      y += h
      h = -h
    }
    if (activeTool.value === 'whiteout') {
      const [pdfXLeft, pdfYBottom] = props.viewport.convertToPdfPoint(x, y + h)
      const [pdfXRight, pdfYTop] = props.viewport.convertToPdfPoint(x + w, y)
      const pdfW = Math.abs(pdfXRight - pdfXLeft)
      const pdfH = Math.abs(pdfYTop - pdfYBottom)
      if (pdfW >= 2 && pdfH >= 2) {
        store.addAnnotation(props.page.id, {
          kind: 'whiteout',
          x: pdfXLeft,
          y: pdfYBottom,
          w: pdfW,
          h: pdfH,
          fill: whiteoutFill.value
        })
        const list = store.annotations[props.page.id] ?? []
        const created = list[list.length - 1]
        selectedAnnotationId.value = created?.id ?? null
      }
    } else if (w > 4 && h > 4) {
      const [pdfXLeft, pdfYBottom] = props.viewport.convertToPdfPoint(x, y + h)
      const [pdfXRight, pdfYTop] = props.viewport.convertToPdfPoint(x + w, y)
      store.addAnnotation(props.page.id, {
        kind: 'highlight',
        x: pdfXLeft,
        y: pdfYBottom,
        w: Math.abs(pdfXRight - pdfXLeft),
        h: Math.abs(pdfYTop - pdfYBottom),
        color: color.value,
        opacity: highlightOpacity.value
      })
    }
    dragRect.value = null
    layerRef.value?.releasePointerCapture?.(event.pointerId)
    return
  }

  if (drawPoints.value.length > 0) {
    const points = drawPoints.value
    if (points.length >= 2) {
      const pdfPath = points
        .map(([sx, sy], i) => {
          const [px, py] = props.viewport.convertToPdfPoint(sx, sy)
          return `${i === 0 ? 'M' : 'L'}${px.toFixed(2)} ${py.toFixed(2)}`
        })
        .join(' ')
      store.addAnnotation(props.page.id, {
        kind: 'draw',
        pathSvg: pdfPath,
        color: color.value,
        strokeWidth: strokeWidth.value
      })
    }
    drawPoints.value = []
    layerRef.value?.releasePointerCapture?.(event.pointerId)
  }
}

const screenForText = (annotation: TextAnnotationT): [number, number] =>
  props.viewport.convertToViewportPoint(annotation.x, annotation.y)

const screenRectForHighlight = (
  annotation: HighlightAnnotationT
): { x: number; y: number; w: number; h: number } => {
  const [x1, y1] = props.viewport.convertToViewportPoint(annotation.x, annotation.y)
  const [x2, y2] = props.viewport.convertToViewportPoint(
    annotation.x + annotation.w,
    annotation.y + annotation.h
  )
  return {
    x: Math.min(x1, x2),
    y: Math.min(y1, y2),
    w: Math.abs(x2 - x1),
    h: Math.abs(y2 - y1)
  }
}

const screenPathForDraw = (annotation: DrawAnnotationT): string => {
  return annotation.pathSvg.replace(
    /([ML])\s*(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/g,
    (_match, cmd: string, xs: string, ys: string) => {
      const [sx, sy] = props.viewport.convertToViewportPoint(parseFloat(xs), parseFloat(ys))
      return `${cmd}${sx.toFixed(2)} ${sy.toFixed(2)}`
    }
  )
}

const inProgressDrawPath = computed(() => {
  if (drawPoints.value.length < 2) return ''
  return drawPoints.value
    .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`)
    .join(' ')
})
</script>

<template>
  <div
    ref="layerRef"
    class="annotation-layer"
    :class="{ 'annotation-layer--interactive': isInteractive }"
    :style="{
      width: `${viewport.width}px`,
      height: `${viewport.height}px`,
      cursor: pointerCursor
    }"
    data-testid="annotation-layer"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="onPointerUp"
  >
    <!-- Whiteouts rendered first so they sit under other annotation kinds in the editor.
         Export iterates the per-page array in order, so creating a whiteout *before* another
         annotation places that annotation on top in both editor and export. -->
    <WhiteoutAnnotation
      v-for="ann in whiteoutAnnotations"
      :key="ann.id"
      :page-id="page.id"
      :annotation="ann"
      :viewport="viewport"
    />
    <!-- Existing annotations -->
    <HighlightAnnotation
      v-for="ann in highlightAnnotations"
      :key="ann.id"
      :page-id="page.id"
      :annotation="ann"
      v-bind="(() => {
        const r = screenRectForHighlight(ann)
        return { screenX: r.x, screenY: r.y, screenW: r.w, screenH: r.h }
      })()"
    />
    <DrawAnnotation
      v-for="ann in drawAnnotations"
      :key="ann.id"
      :page-id="page.id"
      :annotation="ann"
      :screen-path-svg="screenPathForDraw(ann)"
      :screen-width="viewport.width"
      :screen-height="viewport.height"
    />
    <TextAnnotation
      v-for="ann in textAnnotations"
      :key="ann.id"
      :page-id="page.id"
      :annotation="ann"
      v-bind="(() => {
        const [sx, sy] = screenForText(ann)
        return { screenX: sx, screenY: sy }
      })()"
    />
    <ImageAnnotation
      v-for="ann in imageAnnotations"
      :key="ann.id"
      :page-id="page.id"
      :annotation="ann"
      :viewport="viewport"
      :page-size="pageSize"
    />

    <!-- In-progress drag rectangle for highlight / whiteout tool -->
    <div
      v-if="dragRect"
      class="annotation-layer__draft-rect"
      :style="{
        left: `${Math.min(dragRect.x, dragRect.x + dragRect.w)}px`,
        top: `${Math.min(dragRect.y, dragRect.y + dragRect.h)}px`,
        width: `${Math.abs(dragRect.w)}px`,
        height: `${Math.abs(dragRect.h)}px`,
        backgroundColor: activeTool === 'whiteout' ? whiteoutFill : color,
        opacity: activeTool === 'whiteout' ? 0.6 : highlightOpacity
      }"
    />

    <!-- In-progress draw path -->
    <svg
      v-if="inProgressDrawPath"
      class="annotation-layer__draft-draw"
      :width="viewport.width"
      :height="viewport.height"
    >
      <path
        :d="inProgressDrawPath"
        :stroke="color"
        :stroke-width="strokeWidth"
        stroke-linecap="round"
        stroke-linejoin="round"
        fill="none"
      />
    </svg>
  </div>
</template>

<style scoped>
.annotation-layer {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 1;
  pointer-events: none;
}

.annotation-layer--interactive {
  pointer-events: auto;
  cursor: crosshair;
}

.annotation-layer__draft-rect {
  position: absolute;
  border: 1px dashed currentColor;
  pointer-events: none;
}

.annotation-layer__draft-draw {
  position: absolute;
  top: 0;
  left: 0;
  pointer-events: none;
}
</style>
