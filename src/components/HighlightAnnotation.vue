<script setup lang="ts">
import { useDocumentStore, type HighlightAnnotation } from '@/stores/document'

const props = defineProps<{
  pageId: string
  annotation: HighlightAnnotation
  screenX: number
  screenY: number
  screenW: number
  screenH: number
}>()

const store = useDocumentStore()

const remove = () => {
  store.removeAnnotation(props.pageId, props.annotation.id)
}
</script>

<template>
  <div
    class="highlight-annotation"
    :data-testid="`highlight-annotation-${annotation.id}`"
    :style="{
      left: `${screenX}px`,
      top: `${screenY}px`,
      width: `${screenW}px`,
      height: `${screenH}px`,
      backgroundColor: annotation.color,
      opacity: annotation.opacity
    }"
    @click.stop
  >
    <button
      type="button"
      class="highlight-annotation__delete"
      :data-testid="`highlight-annotation-delete-${annotation.id}`"
      title="Delete highlight"
      @click.stop="remove"
    >
      ×
    </button>
  </div>
</template>

<style scoped>
.highlight-annotation {
  position: absolute;
  pointer-events: auto;
  cursor: pointer;
}

.highlight-annotation__delete {
  position: absolute;
  top: -0.6rem;
  right: -0.6rem;
  width: 1.2rem;
  height: 1.2rem;
  border: 0;
  background: #fff;
  border-radius: 50%;
  font-size: 0.85rem;
  cursor: pointer;
  color: #f56c6c;
  line-height: 1;
  padding: 0;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.18);
  display: none;
}

.highlight-annotation:hover .highlight-annotation__delete {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
</style>
