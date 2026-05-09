<script setup lang="ts">
import { ref } from 'vue'
import { useDropZone, useFileDialog } from '@vueuse/core'

const props = defineProps<{ disabled?: boolean }>()
const emit = defineEmits<{ (e: 'files', files: File[]): void }>()

const target = ref<HTMLDivElement | null>(null)

const onDrop = (files: File[] | null) => {
  if (props.disabled || !files) return
  emit('files', files)
}

const { isOverDropZone } = useDropZone(target, {
  onDrop,
  dataTypes: ['application/pdf']
})

const { open, onChange, reset } = useFileDialog({
  accept: 'application/pdf,.pdf',
  multiple: true
})

onChange((files) => {
  if (props.disabled || !files) {
    reset()
    return
  }
  emit('files', Array.from(files))
  reset()
})

defineExpose({ openPicker: open })
</script>

<template>
  <div
    ref="target"
    class="drop-zone"
    :class="{ 'drop-zone--over': isOverDropZone, 'drop-zone--disabled': disabled }"
    data-testid="import-drop-zone"
    @click="open()"
  >
    <p class="drop-zone__hint">
      <strong>Drop PDF files here</strong>
      <span>or click to choose</span>
    </p>
  </div>
</template>

<style scoped>
.drop-zone {
  width: min(640px, 100%);
  border: 2px dashed #c0c4cc;
  border-radius: 12px;
  padding: 3rem 2rem;
  background: #ffffff;
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.drop-zone:hover,
.drop-zone--over {
  border-color: var(--el-color-primary, #2c3e50);
  background: #f7f9fb;
}

.drop-zone--disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.drop-zone__hint {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  margin: 0;
  font-size: 1rem;
  color: #303133;
}

.drop-zone__hint span {
  color: #606266;
  font-size: 0.9rem;
}
</style>
