<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from 'vue'
import { useDocumentStore } from '@/stores/document'
import ThumbnailItem from './ThumbnailItem.vue'

const store = useDocumentStore()

const railRef = ref<HTMLElement | null>(null)
const slotRefs = new Map<string, HTMLElement>()
const setSlotRef = (id: string, el: unknown) => {
  if (el instanceof HTMLElement) slotRefs.set(id, el)
  else slotRefs.delete(id)
}

const dragIndex = ref<number | null>(null)
const overIndex = ref<number | null>(null)
const suppressNextScroll = ref(false)

const isFullyInRailViewport = (slot: HTMLElement, rail: HTMLElement) => {
  const sr = slot.getBoundingClientRect()
  const rr = rail.getBoundingClientRect()
  return sr.top >= rr.top && sr.bottom <= rr.bottom
}

const centerActiveThumbnail = async (behavior: 'auto' | 'smooth' = 'smooth') => {
  if (dragIndex.value !== null) return
  if (suppressNextScroll.value) {
    suppressNextScroll.value = false
    return
  }
  const id = store.activePageId
  if (!id) return
  await nextTick()
  if (dragIndex.value !== null) return
  if (store.activePageId !== id) return
  const slot = slotRefs.get(id)
  const rail = railRef.value
  if (!slot || !rail) return
  if (isFullyInRailViewport(slot, rail)) return
  slot.scrollIntoView({ block: 'center', behavior, inline: 'nearest' })
}

const onSelect = (pageId: string) => {
  if (store.activePageId !== pageId) {
    suppressNextScroll.value = true
  }
  store.setActivePage(pageId)
}

const onDragStart = (index: number, ev: DragEvent) => {
  dragIndex.value = index
  if (ev.dataTransfer) {
    ev.dataTransfer.effectAllowed = 'move'
    ev.dataTransfer.setData('text/plain', String(index))
  }
}

const onDragOver = (index: number, ev: DragEvent) => {
  if (dragIndex.value === null) return
  ev.preventDefault()
  if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'move'
  overIndex.value = index
}

const onDrop = (index: number) => {
  const from = dragIndex.value
  if (from !== null && from !== index) {
    const page = store.pages[from]
    if (page) store.movePage(page.id, index)
  }
  dragIndex.value = null
  overIndex.value = null
  centerActiveThumbnail()
}

const onDragEnd = () => {
  dragIndex.value = null
  overIndex.value = null
  centerActiveThumbnail()
}

watch(
  () => store.activePageId,
  () => {
    centerActiveThumbnail('smooth')
  }
)

onMounted(() => {
  centerActiveThumbnail('auto')
})
</script>

<template>
  <aside ref="railRef" class="thumbnail-rail" data-testid="thumbnail-rail">
    <div
      v-for="(page, index) in store.pages"
      :key="page.id"
      :ref="(el) => setSlotRef(page.id, el)"
      class="thumbnail-rail__slot"
      draggable="true"
      @dragstart="onDragStart(index, $event)"
      @dragover="onDragOver(index, $event)"
      @drop="onDrop(index)"
      @dragend="onDragEnd"
    >
      <ThumbnailItem
        :page="page"
        :index="index"
        :source="store.sources[page.sourceIndex]!"
        :active="store.activePageId === page.id"
        :drop-target="overIndex === index && dragIndex !== index"
        @select="onSelect(page.id)"
        @rotate="store.rotatePage(page.id)"
        @delete="store.deletePage(page.id)"
      />
    </div>
  </aside>
</template>

<style scoped>
.thumbnail-rail {
  width: 180px;
  flex-shrink: 0;
  border-right: 1px solid #ebeef5;
  background: #fafafa;
  padding: 0.75rem 0.5rem;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.thumbnail-rail__slot {
  list-style: none;
}
</style>
