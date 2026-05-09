<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useDocumentStore } from '@/stores/document'
import { usePdfRenderer } from '@/composables/usePdfRenderer'
import AnnotationLayer, { type ViewportLike } from './AnnotationLayer.vue'

const store = useDocumentStore()
const { getPage } = usePdfRenderer()

const canvasRef = ref<HTMLCanvasElement | null>(null)
const error = ref<string | null>(null)
const viewport = ref<ViewportLike | null>(null)

const activePage = computed(() => store.pages.find((p) => p.id === store.activePageId))
const activeSource = computed(() => {
  const page = activePage.value
  if (!page) return null
  return store.sources[page.sourceIndex] ?? null
})

const SCALE = 1.5

const render = async () => {
  if (!canvasRef.value || !activePage.value || !activeSource.value) return
  error.value = null
  try {
    const page = await getPage(activeSource.value, activePage.value.sourcePageIndex)
    const vp = page.getViewport({ scale: SCALE, rotation: activePage.value.rotation })
    canvasRef.value.width = vp.width
    canvasRef.value.height = vp.height
    const ctx = canvasRef.value.getContext('2d')
    if (!ctx) throw new Error('Cannot acquire 2d canvas context')
    await page.render({
      canvasContext: ctx,
      viewport: vp,
      canvas: canvasRef.value
    }).promise
    viewport.value = vp as unknown as ViewportLike
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Render failed'
  }
}

watch(
  () => [activePage.value?.id, activePage.value?.rotation],
  () => {
    render()
  }
)

onMounted(render)
</script>

<template>
  <section class="page-canvas" data-testid="page-canvas">
    <div v-if="activePage" class="page-canvas__stage">
      <canvas
        ref="canvasRef"
        class="page-canvas__canvas"
        :data-rotation="activePage.rotation"
      />
      <AnnotationLayer
        v-if="viewport"
        :page="activePage"
        :viewport="viewport"
      />
    </div>
    <p v-else class="page-canvas__empty">No page selected</p>
    <p v-if="error" class="page-canvas__error">{{ error }}</p>
  </section>
</template>

<style scoped>
.page-canvas {
  flex: 1;
  display: flex;
  align-items: safe center;
  justify-content: safe center;
  padding: 1.5rem;
  overflow: auto;
  background: #f5f5f7;
  position: relative;
}

.page-canvas__stage {
  position: relative;
  display: inline-block;
  background: #ffffff;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.08);
}

.page-canvas__canvas {
  display: block;
  max-width: 100%;
  max-height: 100%;
}

.page-canvas__empty {
  color: #909399;
}

.page-canvas__error {
  position: absolute;
  bottom: 1rem;
  left: 1rem;
  color: #f56c6c;
  font-size: 0.85rem;
}
</style>
