<script setup lang="ts">
import { watch } from 'vue'
import { ElMessage } from 'element-plus'
import { useFileDialog } from '@vueuse/core'
import { useAnnotationTool, type Tool } from '@/composables/useAnnotationTool'
import { validateImageFile } from '@/composables/useImageFile'

const { activeTool, color, strokeWidth, fontSize, pendingImage, whiteoutFill } =
  useAnnotationTool()

const tools: { value: Tool; label: string }[] = [
  { value: 'select', label: 'Select' },
  { value: 'text', label: 'Text' },
  { value: 'highlight', label: 'Highlight' },
  { value: 'draw', label: 'Draw' },
  { value: 'image', label: 'Image' },
  { value: 'whiteout', label: 'Whiteout' }
]

const { open, onChange, onCancel, reset } = useFileDialog({
  accept: 'image/png,image/jpeg',
  multiple: false
})

let previousTool: Tool = 'select'
let awaitingPick = false

const revertToPrevious = () => {
  awaitingPick = false
  pendingImage.value = null
  activeTool.value = previousTool === 'image' ? 'select' : previousTool
}

onChange(async (files) => {
  const file = files?.[0] ?? null
  if (!file) return
  awaitingPick = false
  const result = await validateImageFile(file)
  reset()
  if (!result.ok) {
    ElMessage.error(result.error.message)
    revertToPrevious()
    return
  }
  pendingImage.value = result.payload
})

onCancel(() => {
  if (!awaitingPick) return
  revertToPrevious()
})

const selectTool = (next: Tool) => {
  if (next === 'image') {
    previousTool = activeTool.value === 'image' ? 'select' : activeTool.value
    activeTool.value = 'image'
    pendingImage.value = null
    awaitingPick = true
    open()
    return
  }
  activeTool.value = next
}

watch(activeTool, (next) => {
  if (next !== 'image') {
    pendingImage.value = null
    awaitingPick = false
  }
})
</script>

<template>
  <div class="annotation-toolbar" data-testid="annotation-toolbar">
    <div class="annotation-toolbar__group" role="radiogroup" aria-label="Tool">
      <button
        v-for="t in tools"
        :key="t.value"
        type="button"
        class="annotation-toolbar__tool"
        :class="{ 'annotation-toolbar__tool--active': activeTool === t.value }"
        :data-testid="`annotation-tool-${t.value}`"
        :aria-pressed="activeTool === t.value"
        @click="selectTool(t.value)"
      >
        {{ t.label }}
      </button>
    </div>
    <label
      v-if="activeTool !== 'image' && activeTool !== 'whiteout'"
      class="annotation-toolbar__field"
      data-testid="annotation-color-field"
    >
      <span class="annotation-toolbar__label">Color</span>
      <input
        v-model="color"
        type="color"
        data-testid="annotation-color"
        class="annotation-toolbar__color"
      />
    </label>
    <label
      v-if="activeTool === 'whiteout'"
      class="annotation-toolbar__field"
      data-testid="annotation-whiteout-field"
    >
      <span class="annotation-toolbar__label">Fill</span>
      <input
        v-model="whiteoutFill"
        type="color"
        data-testid="annotation-whiteout-fill"
        class="annotation-toolbar__color"
      />
    </label>
    <label
      v-if="activeTool === 'draw'"
      class="annotation-toolbar__field"
      data-testid="annotation-stroke-field"
    >
      <span class="annotation-toolbar__label">Stroke</span>
      <input
        v-model.number="strokeWidth"
        type="range"
        min="1"
        max="12"
        step="1"
        data-testid="annotation-stroke"
      />
      <span class="annotation-toolbar__readout">{{ strokeWidth }}px</span>
    </label>
    <label
      v-if="activeTool === 'text'"
      class="annotation-toolbar__field"
      data-testid="annotation-font-field"
    >
      <span class="annotation-toolbar__label">Size</span>
      <input
        v-model.number="fontSize"
        type="range"
        min="8"
        max="48"
        step="1"
        data-testid="annotation-font-size"
      />
      <span class="annotation-toolbar__readout">{{ fontSize }}px</span>
    </label>
    <span
      v-if="activeTool === 'image' && pendingImage"
      class="annotation-toolbar__hint"
      data-testid="annotation-image-pending"
    >
      Click on a page to place the image
    </span>
  </div>
</template>

<style scoped>
.annotation-toolbar {
  display: flex;
  align-items: center;
  gap: 1.25rem;
  border-top: 1px solid #ebeef5;
  padding: 0.5rem 1rem;
  background: #fff;
  font-size: 0.875rem;
}

.annotation-toolbar__group {
  display: flex;
  gap: 0.25rem;
  padding: 0.15rem;
  background: #f5f5f7;
  border-radius: 6px;
}

.annotation-toolbar__tool {
  border: 0;
  background: transparent;
  padding: 0.3rem 0.75rem;
  border-radius: 4px;
  cursor: pointer;
  color: #303133;
  font-size: inherit;
}

.annotation-toolbar__tool:hover {
  background: #ebeef5;
}

.annotation-toolbar__tool--active {
  background: #ffffff;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
  font-weight: 600;
  color: var(--el-color-primary, #2c3e50);
}

.annotation-toolbar__field {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.annotation-toolbar__label {
  color: #606266;
}

.annotation-toolbar__color {
  width: 28px;
  height: 28px;
  border: 1px solid #dcdfe6;
  border-radius: 4px;
  padding: 0;
  background: transparent;
  cursor: pointer;
}

.annotation-toolbar__readout {
  color: #909399;
  font-variant-numeric: tabular-nums;
  width: 2.5em;
  text-align: right;
}

.annotation-toolbar__hint {
  color: var(--el-color-primary, #2c3e50);
  font-size: 0.85rem;
}
</style>
