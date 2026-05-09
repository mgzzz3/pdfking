<script setup lang="ts">
import { ref, watch } from 'vue'

const props = defineProps<{ visible: boolean; pageCount: number }>()
const emit = defineEmits<{
  (e: 'update:visible', v: boolean): void
  (e: 'confirm', range: { from: number; to: number }): void
}>()

const from = ref(1)
const to = ref(1)
const error = ref<string | null>(null)

watch(
  () => props.visible,
  (v) => {
    if (v) {
      from.value = 1
      to.value = Math.max(1, props.pageCount)
      error.value = null
    }
  }
)

const validate = (): string | null => {
  if (!Number.isInteger(from.value) || !Number.isInteger(to.value)) {
    return 'Page numbers must be whole numbers'
  }
  if (from.value < 1 || from.value > props.pageCount) {
    return `From must be between 1 and ${props.pageCount}`
  }
  if (to.value < 1 || to.value > props.pageCount) {
    return `To must be between 1 and ${props.pageCount}`
  }
  if (from.value > to.value) {
    return 'From must be less than or equal to To'
  }
  return null
}

const onConfirm = () => {
  const err = validate()
  if (err) {
    error.value = err
    return
  }
  emit('confirm', { from: from.value, to: to.value })
  emit('update:visible', false)
}

const onCancel = () => {
  emit('update:visible', false)
}
</script>

<template>
  <el-dialog
    :model-value="visible"
    title="Split — export a page range"
    width="420px"
    :append-to-body="true"
    :close-on-click-modal="false"
    data-testid="split-dialog"
    @update:model-value="emit('update:visible', $event)"
  >
    <p class="split-dialog__hint">Document has {{ pageCount }} pages.</p>
    <div class="split-dialog__inputs">
      <label class="split-dialog__field">
        <span>From</span>
        <input
          v-model.number="from"
          type="number"
          :min="1"
          :max="pageCount"
          data-testid="split-from"
        />
      </label>
      <label class="split-dialog__field">
        <span>To</span>
        <input
          v-model.number="to"
          type="number"
          :min="1"
          :max="pageCount"
          data-testid="split-to"
        />
      </label>
    </div>
    <p v-if="error" class="split-dialog__error" data-testid="split-error">
      {{ error }}
    </p>
    <template #footer>
      <el-button data-testid="split-cancel" @click="onCancel">Cancel</el-button>
      <el-button type="primary" data-testid="split-confirm" @click="onConfirm">
        Export range
      </el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.split-dialog__hint {
  margin: 0 0 0.75rem;
  color: #606266;
  font-size: 0.9rem;
}

.split-dialog__inputs {
  display: flex;
  gap: 1rem;
}

.split-dialog__field {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  font-size: 0.875rem;
  color: #303133;
}

.split-dialog__field input {
  border: 1px solid #dcdfe6;
  border-radius: 4px;
  padding: 0.4rem 0.5rem;
  font-size: 0.95rem;
}

.split-dialog__error {
  margin: 0.75rem 0 0;
  color: #f56c6c;
  font-size: 0.85rem;
}
</style>
