<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import type { PageRef, PdfSource } from '@/stores/document'
import { usePdfRenderer } from '@/composables/usePdfRenderer'

const props = defineProps<{
  page: PageRef
  index: number
  source: PdfSource
  active: boolean
  dropTarget?: boolean
}>()

const emit = defineEmits<{
  (e: 'select'): void
  (e: 'rotate'): void
  (e: 'delete'): void
}>()

const canvasRef = ref<HTMLCanvasElement | null>(null)
const { renderToCanvas } = usePdfRenderer()

const render = async () => {
  if (!canvasRef.value) return
  try {
    await renderToCanvas(
      props.source,
      props.page.sourcePageIndex,
      canvasRef.value,
      props.page.rotation,
      0.35
    )
  } catch {
    // Render errors fall through quietly; the canvas remains blank. Real-world
    // failures surface in the page canvas instead.
  }
}

onMounted(render)
watch(
  () => [props.page.sourcePageIndex, props.page.sourceIndex, props.page.rotation],
  render
)
</script>

<template>
  <div
    class="thumbnail-item"
    :class="{
      'thumbnail-item--active': active,
      'thumbnail-item--drop-target': dropTarget
    }"
    :data-testid="`thumbnail-item-${index}`"
    :data-rotation="page.rotation"
    :data-active="active ? 'true' : 'false'"
    @click="emit('select')"
  >
    <span class="thumbnail-item__index">{{ index + 1 }}</span>
    <canvas ref="canvasRef" class="thumbnail-item__canvas" />
    <div class="thumbnail-item__actions">
      <button
        type="button"
        class="thumbnail-item__action"
        :data-testid="`thumbnail-action-rotate-${index}`"
        title="Rotate 90°"
        @click.stop="emit('rotate')"
      >
        ↻
      </button>
      <button
        type="button"
        class="thumbnail-item__action thumbnail-item__action--danger"
        :data-testid="`thumbnail-action-delete-${index}`"
        title="Delete page"
        @click.stop="emit('delete')"
      >
        ✕
      </button>
    </div>
  </div>
</template>

<style scoped>
.thumbnail-item {
  position: relative;
  border: 2px solid transparent;
  border-radius: 6px;
  background: #f5f5f7;
  padding: 0.4rem;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
  transition: border-color 0.12s ease, background-color 0.12s ease;
}

.thumbnail-item:hover {
  background: #ebeef5;
}

.thumbnail-item--active {
  border-color: var(--el-color-primary, #2c3e50);
  background: #ffffff;
  box-shadow: 0 1px 4px rgba(44, 62, 80, 0.12);
}

.thumbnail-item--drop-target {
  border-color: var(--el-color-primary-light-3, #4a5b6c);
  border-style: dashed;
}

.thumbnail-item__index {
  font-size: 0.75rem;
  color: #909399;
}

.thumbnail-item__canvas {
  max-width: 100%;
  height: auto;
  background: #ffffff;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
}

.thumbnail-item__actions {
  display: flex;
  gap: 0.25rem;
  margin-top: 0.25rem;
}

.thumbnail-item__action {
  width: 1.5rem;
  height: 1.5rem;
  border: 1px solid #dcdfe6;
  border-radius: 4px;
  background: #ffffff;
  font-size: 0.85rem;
  cursor: pointer;
  color: #303133;
  line-height: 1;
}

.thumbnail-item__action:hover {
  background: #f0f2f5;
}

.thumbnail-item__action--danger {
  color: #f56c6c;
  border-color: #fbc4c4;
}

.thumbnail-item__action--danger:hover {
  background: #fef0f0;
}
</style>
