<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import ImportDropZone from '@/components/ImportDropZone.vue'
import { useDocumentStore } from '@/stores/document'
import { useFileImport } from '@/composables/useFileImport'

const router = useRouter()
const store = useDocumentStore()
const { importFiles } = useFileImport()
const isImporting = ref(false)
const dropZoneRef = ref<InstanceType<typeof ImportDropZone> | null>(null)

onMounted(() => {
  document.title = 'PDF King'
})

const handleFiles = async (files: File[]) => {
  if (isImporting.value || files.length === 0) return
  isImporting.value = true
  try {
    const { accepted, rejected } = await importFiles(files)
    for (const r of rejected) {
      ElMessage.error(`${r.name}: ${r.reason}`)
    }
    if (accepted.length === 0) return
    store.reset()
    for (const source of accepted) {
      store.importSource(source)
    }
    await router.push({ name: 'editor' })
  } finally {
    isImporting.value = false
  }
}

const triggerPicker = () => {
  dropZoneRef.value?.openPicker()
}
</script>

<template>
  <section class="home">
    <h1 class="home__title">PDF King</h1>
    <p class="home__tagline">Edit, modify, and merge PDFs in your browser.</p>
    <ImportDropZone
      ref="dropZoneRef"
      :disabled="isImporting"
      @files="handleFiles"
    />
    <el-button
      type="primary"
      :loading="isImporting"
      data-testid="import-button"
      @click="triggerPicker"
    >
      Choose PDF files
    </el-button>
  </section>
</template>

<style scoped>
.home {
  padding: 4rem 2rem;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.5rem;
}

.home__title {
  font-size: 3rem;
  margin: 0;
}

.home__tagline {
  font-size: 1.125rem;
  color: #555;
  margin: 0 0 0.5rem;
}
</style>
