<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue'
import { useDocumentStore, type TextAnnotation } from '@/stores/document'

const props = defineProps<{
  pageId: string
  annotation: TextAnnotation
  screenX: number
  screenY: number
}>()

const store = useDocumentStore()
const inputRef = ref<HTMLInputElement | null>(null)
const localText = ref(props.annotation.text)
const isEditing = ref(props.annotation.text === '')

onMounted(async () => {
  if (isEditing.value) {
    await nextTick()
    inputRef.value?.focus()
  }
})

const commit = () => {
  const trimmed = localText.value.trim()
  if (!trimmed) {
    store.removeAnnotation(props.pageId, props.annotation.id)
    return
  }
  store.updateAnnotation(props.pageId, props.annotation.id, { text: localText.value })
  isEditing.value = false
}

const startEdit = () => {
  isEditing.value = true
  nextTick(() => inputRef.value?.focus())
}

const remove = () => {
  store.removeAnnotation(props.pageId, props.annotation.id)
}
</script>

<template>
  <div
    class="text-annotation"
    :data-testid="`text-annotation-${annotation.id}`"
    :style="{
      left: `${screenX}px`,
      top: `${screenY}px`,
      color: annotation.color,
      fontSize: `${annotation.fontSize}px`
    }"
    @click.stop
  >
    <input
      v-if="isEditing"
      ref="inputRef"
      v-model="localText"
      class="text-annotation__input"
      :style="{ color: annotation.color, fontSize: `${annotation.fontSize}px` }"
      @blur="commit"
      @keydown.enter.prevent="commit"
      @keydown.escape="commit"
    />
    <span v-else class="text-annotation__text" @click="startEdit">
      {{ annotation.text }}
    </span>
    <button
      v-if="!isEditing"
      type="button"
      class="text-annotation__delete"
      :data-testid="`text-annotation-delete-${annotation.id}`"
      @click.stop="remove"
    >
      ×
    </button>
  </div>
</template>

<style scoped>
.text-annotation {
  position: absolute;
  transform: translateY(-100%);
  display: inline-flex;
  align-items: baseline;
  gap: 0.25rem;
  pointer-events: auto;
}

.text-annotation__input {
  border: 1px dashed currentColor;
  background: rgba(255, 255, 255, 0.85);
  font: inherit;
  color: inherit;
  padding: 0 2px;
  outline: none;
  min-width: 4ch;
}

.text-annotation__text {
  cursor: text;
  white-space: pre;
  background: rgba(255, 255, 255, 0.5);
  padding: 0 2px;
}

.text-annotation__delete {
  width: 1.1rem;
  height: 1.1rem;
  border: 0;
  background: rgba(255, 255, 255, 0.9);
  border-radius: 50%;
  font-size: 0.85rem;
  cursor: pointer;
  color: #f56c6c;
  line-height: 1;
  padding: 0;
  display: none;
}

.text-annotation:hover .text-annotation__delete {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
</style>
