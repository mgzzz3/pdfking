<script setup lang="ts">
import { useDocumentStore, type DrawAnnotation } from '@/stores/document'

const props = defineProps<{
  pageId: string
  annotation: DrawAnnotation
  screenPathSvg: string
  screenWidth: number
  screenHeight: number
}>()

const store = useDocumentStore()

const remove = () => {
  store.removeAnnotation(props.pageId, props.annotation.id)
}
</script>

<template>
  <svg
    class="draw-annotation"
    :data-testid="`draw-annotation-${annotation.id}`"
    :width="screenWidth"
    :height="screenHeight"
    @dblclick.stop="remove"
  >
    <path
      :d="screenPathSvg"
      :stroke="annotation.color"
      :stroke-width="annotation.strokeWidth"
      stroke-linecap="round"
      stroke-linejoin="round"
      fill="none"
    />
  </svg>
</template>

<style scoped>
.draw-annotation {
  position: absolute;
  top: 0;
  left: 0;
  pointer-events: auto;
  cursor: pointer;
}
</style>
