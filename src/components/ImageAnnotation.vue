<script setup lang="ts">
import { computed, onBeforeUnmount, onUnmounted, ref, shallowRef, watch } from 'vue'
import { useDocumentStore, type ImageAnnotation } from '@/stores/document'
import { useAnnotationTool } from '@/composables/useAnnotationTool'
import { resizeRect, type Handle, type Rect } from '@/composables/imageResize'
import type { ViewportLike } from './AnnotationLayer.vue'

const props = defineProps<{
  pageId: string
  annotation: ImageAnnotation
  viewport: ViewportLike
  pageSize: { width: number; height: number }
}>()

const store = useDocumentStore()
const { activeTool, selectedAnnotationId } = useAnnotationTool()

const isSelected = computed(
  () => activeTool.value === 'select' && selectedAnnotationId.value === props.annotation.id
)

const objectUrl = shallowRef<string | null>(null)
const lastBytesRef = shallowRef<Uint8Array | null>(null)

const refreshObjectUrl = () => {
  if (lastBytesRef.value === props.annotation.bytes && objectUrl.value) return
  if (objectUrl.value) URL.revokeObjectURL(objectUrl.value)
  const blob = new Blob([props.annotation.bytes], { type: props.annotation.mimeType })
  objectUrl.value = URL.createObjectURL(blob)
  lastBytesRef.value = props.annotation.bytes
}
refreshObjectUrl()
watch(
  () => props.annotation.bytes,
  () => refreshObjectUrl()
)

onBeforeUnmount(() => {
  if (objectUrl.value) URL.revokeObjectURL(objectUrl.value)
})
onUnmounted(() => {
  // Defensive — Element Plus teardown sometimes runs after onBeforeUnmount.
  if (objectUrl.value) {
    URL.revokeObjectURL(objectUrl.value)
    objectUrl.value = null
  }
})

const screenRect = computed(() => {
  // Convert the four corners through the viewport so rotation is handled correctly.
  const [x1, y1] = props.viewport.convertToViewportPoint(props.annotation.x, props.annotation.y)
  const [x2, y2] = props.viewport.convertToViewportPoint(
    props.annotation.x + props.annotation.w,
    props.annotation.y + props.annotation.h
  )
  return {
    x: Math.min(x1, x2),
    y: Math.min(y1, y2),
    w: Math.abs(x2 - x1),
    h: Math.abs(y2 - y1)
  }
})

const select = (event: MouseEvent) => {
  event.stopPropagation()
  if (activeTool.value !== 'select') return
  selectedAnnotationId.value = props.annotation.id
}

const remove = () => {
  store.removeAnnotation(props.pageId, props.annotation.id)
  if (selectedAnnotationId.value === props.annotation.id) {
    selectedAnnotationId.value = null
  }
}

const dragging = ref(false)
const dragStart = ref<{ pointerX: number; pointerY: number; rect: Rect } | null>(null)

const onDragStart = (event: PointerEvent) => {
  if (activeTool.value !== 'select') return
  if (event.button !== 0) return
  selectedAnnotationId.value = props.annotation.id
  event.stopPropagation()
  event.preventDefault()
  dragging.value = true
  dragStart.value = {
    pointerX: event.clientX,
    pointerY: event.clientY,
    rect: { x: props.annotation.x, y: props.annotation.y, w: props.annotation.w, h: props.annotation.h }
  }
  ;(event.target as HTMLElement)?.setPointerCapture?.(event.pointerId)
}

const screenDeltaToPdf = (dxScreen: number, dyScreen: number): { dx: number; dy: number } => {
  const [x0, y0] = props.viewport.convertToPdfPoint(0, 0)
  const [x1, y1] = props.viewport.convertToPdfPoint(dxScreen, dyScreen)
  return { dx: x1 - x0, dy: y1 - y0 }
}

const onDragMove = (event: PointerEvent) => {
  if (!dragging.value || !dragStart.value) return
  event.stopPropagation()
  const dxScreen = event.clientX - dragStart.value.pointerX
  const dyScreen = event.clientY - dragStart.value.pointerY
  const { dx, dy } = screenDeltaToPdf(dxScreen, dyScreen)
  const next = {
    ...props.annotation,
    x: dragStart.value.rect.x + dx,
    y: dragStart.value.rect.y + dy
  }
  store.updateAnnotation(props.pageId, props.annotation.id, next)
}

const onDragEnd = (event: PointerEvent) => {
  if (!dragging.value) return
  dragging.value = false
  dragStart.value = null
  ;(event.target as HTMLElement)?.releasePointerCapture?.(event.pointerId)
}

const resizing = ref<{
  handle: Handle
  pointerX: number
  pointerY: number
  rect: Rect
  shift: boolean
} | null>(null)

const HANDLES: Handle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']

const isCorner = (h: Handle): boolean => h === 'nw' || h === 'ne' || h === 'se' || h === 'sw'

const onResizeStart = (handle: Handle, event: PointerEvent) => {
  if (event.button !== 0) return
  event.stopPropagation()
  event.preventDefault()
  resizing.value = {
    handle,
    pointerX: event.clientX,
    pointerY: event.clientY,
    rect: { x: props.annotation.x, y: props.annotation.y, w: props.annotation.w, h: props.annotation.h },
    shift: event.shiftKey
  }
  ;(event.target as HTMLElement)?.setPointerCapture?.(event.pointerId)
}

const onResizeMove = (event: PointerEvent) => {
  if (!resizing.value) return
  event.stopPropagation()
  const dxScreen = event.clientX - resizing.value.pointerX
  const dyScreen = event.clientY - resizing.value.pointerY
  const { dx, dy } = screenDeltaToPdf(dxScreen, dyScreen)
  const preserveAspect = isCorner(resizing.value.handle) && !event.shiftKey
  const next = resizeRect(resizing.value.rect, resizing.value.handle, dx, dy, {
    preserveAspect
  })
  store.updateAnnotation(props.pageId, props.annotation.id, next)
}

const onResizeEnd = (event: PointerEvent) => {
  if (!resizing.value) return
  resizing.value = null
  ;(event.target as HTMLElement)?.releasePointerCapture?.(event.pointerId)
}

const resetNaturalSize = () => {
  const longerEdgeMax = Math.max(props.pageSize.width, props.pageSize.height) * 0.5
  const longerEdge = Math.max(props.annotation.naturalWidth, props.annotation.naturalHeight)
  const scale =
    longerEdge > longerEdgeMax && longerEdge > 0 ? longerEdgeMax / longerEdge : 1
  const w = props.annotation.naturalWidth * scale
  const h = props.annotation.naturalHeight * scale
  const cx = props.annotation.x + props.annotation.w / 2
  const cy = props.annotation.y + props.annotation.h / 2
  store.updateAnnotation(props.pageId, props.annotation.id, {
    x: cx - w / 2,
    y: cy - h / 2,
    w,
    h
  })
}
</script>

<template>
  <div
    class="image-annotation"
    :class="{ 'image-annotation--selected': isSelected }"
    :data-testid="`image-annotation-${annotation.id}`"
    :style="{
      left: `${screenRect.x}px`,
      top: `${screenRect.y}px`,
      width: `${screenRect.w}px`,
      height: `${screenRect.h}px`,
      transform: annotation.rotation ? `rotate(${-annotation.rotation}deg)` : undefined
    }"
    @click="select"
    @pointerdown="onDragStart"
    @pointermove="onDragMove"
    @pointerup="onDragEnd"
    @pointercancel="onDragEnd"
  >
    <img
      v-if="objectUrl"
      :src="objectUrl"
      :alt="`image annotation ${annotation.id}`"
      class="image-annotation__img"
      draggable="false"
    />
    <template v-if="isSelected">
      <button
        v-for="h in HANDLES"
        :key="h"
        type="button"
        :data-testid="`image-annotation-handle-${annotation.id}-${h}`"
        :class="['image-annotation__handle', `image-annotation__handle--${h}`]"
        @pointerdown="(e) => onResizeStart(h, e)"
        @pointermove="onResizeMove"
        @pointerup="onResizeEnd"
        @pointercancel="onResizeEnd"
      />
      <div class="image-annotation__toolbar" @pointerdown.stop>
        <button
          type="button"
          class="image-annotation__action"
          :data-testid="`image-annotation-reset-${annotation.id}`"
          title="Reset to natural size"
          @click.stop="resetNaturalSize"
        >
          ↺
        </button>
        <button
          type="button"
          class="image-annotation__action image-annotation__action--danger"
          :data-testid="`image-annotation-delete-${annotation.id}`"
          title="Delete image"
          @click.stop="remove"
        >
          ×
        </button>
      </div>
    </template>
  </div>
</template>

<style scoped>
.image-annotation {
  position: absolute;
  pointer-events: auto;
  cursor: move;
  box-sizing: border-box;
}

.image-annotation--selected {
  outline: 1px dashed var(--el-color-primary, #2c3e50);
  outline-offset: 2px;
}

.image-annotation__img {
  width: 100%;
  height: 100%;
  display: block;
  user-select: none;
  -webkit-user-drag: none;
}

.image-annotation__handle {
  position: absolute;
  width: 10px;
  height: 10px;
  background: #fff;
  border: 1px solid var(--el-color-primary, #2c3e50);
  border-radius: 2px;
  padding: 0;
  cursor: pointer;
}

.image-annotation__handle--nw {
  top: -6px;
  left: -6px;
  cursor: nwse-resize;
}

.image-annotation__handle--n {
  top: -6px;
  left: calc(50% - 5px);
  cursor: ns-resize;
}

.image-annotation__handle--ne {
  top: -6px;
  right: -6px;
  cursor: nesw-resize;
}

.image-annotation__handle--e {
  top: calc(50% - 5px);
  right: -6px;
  cursor: ew-resize;
}

.image-annotation__handle--se {
  bottom: -6px;
  right: -6px;
  cursor: nwse-resize;
}

.image-annotation__handle--s {
  bottom: -6px;
  left: calc(50% - 5px);
  cursor: ns-resize;
}

.image-annotation__handle--sw {
  bottom: -6px;
  left: -6px;
  cursor: nesw-resize;
}

.image-annotation__handle--w {
  top: calc(50% - 5px);
  left: -6px;
  cursor: ew-resize;
}

.image-annotation__toolbar {
  position: absolute;
  top: -2.2rem;
  right: 0;
  display: flex;
  gap: 0.25rem;
  background: #fff;
  border-radius: 4px;
  padding: 0.15rem 0.25rem;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.18);
}

.image-annotation__action {
  border: 0;
  background: transparent;
  cursor: pointer;
  font-size: 0.95rem;
  color: #303133;
  padding: 0.1rem 0.35rem;
  border-radius: 3px;
}

.image-annotation__action:hover {
  background: #f5f5f7;
}

.image-annotation__action--danger {
  color: #f56c6c;
}
</style>
