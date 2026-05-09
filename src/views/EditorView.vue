<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useFileDialog } from '@vueuse/core'
import { ElMessage } from 'element-plus'
import ThumbnailRail from '@/components/ThumbnailRail.vue'
import PageCanvas from '@/components/PageCanvas.vue'
import AnnotationToolbar from '@/components/AnnotationToolbar.vue'
import SplitDialog from '@/components/SplitDialog.vue'
import { useDocumentStore } from '@/stores/document'
import { useKeyboardShortcuts } from '@/composables/useKeyboardShortcuts'
import { useFileImport } from '@/composables/useFileImport'
import { useExport } from '@/composables/useExport'

const store = useDocumentStore()
const { importFiles } = useFileImport()
const { exportFull, exportRange } = useExport()
useKeyboardShortcuts()

const splitVisible = ref(false)
const isMerging = ref(false)
const isExporting = ref(false)

const {
  open: openMergeDialog,
  onChange: onMergeFiles,
  reset: resetMergePicker
} = useFileDialog({ accept: 'application/pdf,.pdf', multiple: true })

onMergeFiles(async (files) => {
  if (!files || files.length === 0) {
    resetMergePicker()
    return
  }
  isMerging.value = true
  try {
    const list = Array.from(files)
    const { accepted, rejected } = await importFiles(list)
    for (const r of rejected) ElMessage.error(`${r.name}: ${r.reason}`)
    if (accepted.length > 0) {
      store.appendSources(accepted)
      ElMessage.success(`Added ${accepted.length} PDF${accepted.length > 1 ? 's' : ''}`)
    }
  } finally {
    isMerging.value = false
    resetMergePicker()
  }
})

const onConfirmSplit = async (range: { from: number; to: number }) => {
  splitVisible.value = false
  await exportRange(range.from, range.to)
}

const onExport = async () => {
  if (isExporting.value) return
  isExporting.value = true
  try {
    await exportFull()
  } finally {
    isExporting.value = false
  }
}

onMounted(() => {
  document.title = 'PDF King'
})
</script>

<template>
  <div class="editor" data-testid="editor-view">
    <header class="editor__toolbar">
      <span class="editor__title">PDF King</span>
      <div class="editor__toolbar-actions">
        <el-button
          :disabled="!store.canUndo"
          data-testid="editor-undo-button"
          @click="store.undo()"
        >
          Undo
        </el-button>
        <el-button
          :disabled="!store.canRedo"
          data-testid="editor-redo-button"
          @click="store.redo()"
        >
          Redo
        </el-button>
        <el-button
          :loading="isMerging"
          data-testid="editor-add-button"
          @click="openMergeDialog()"
        >
          Add
        </el-button>
        <el-button
          :disabled="store.pages.length < 1"
          data-testid="editor-split-button"
          @click="splitVisible = true"
        >
          Split
        </el-button>
        <el-button
          type="primary"
          :loading="isExporting"
          :disabled="store.pages.length < 1"
          data-testid="editor-export-button"
          @click="onExport"
        >
          Export
        </el-button>
      </div>
    </header>
    <main class="editor__body">
      <ThumbnailRail />
      <PageCanvas />
    </main>
    <AnnotationToolbar />
    <SplitDialog
      v-model:visible="splitVisible"
      :page-count="store.pages.length"
      @confirm="onConfirmSplit"
    />
  </div>
</template>

<style scoped>
.editor {
  height: 100vh;
  display: flex;
  flex-direction: column;
  background: #fafafa;
}

.editor__toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.75rem 1.25rem;
  background: #fff;
  border-bottom: 1px solid #ebeef5;
}

.editor__title {
  font-weight: 600;
  letter-spacing: 0.02em;
}

.editor__toolbar-actions {
  display: flex;
  gap: 0.5rem;
}

.editor__body {
  flex: 1;
  display: flex;
  min-height: 0;
}
</style>
