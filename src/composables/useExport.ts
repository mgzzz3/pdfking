import { ElMessage } from 'element-plus'
import {
  exportRangeToBytes,
  exportToBytes,
  type CjkFontFetchError,
  type ExportResult,
  type ImageEmbedError
} from '@/services/pdf/exporter'
import { useDocumentStore } from '@/stores/document'

const stripExtension = (name: string): string => name.replace(/\.pdf$/i, '')

const triggerDownload = (bytes: Uint8Array, fileName: string): void => {
  const blob = new Blob([bytes], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  anchor.style.display = 'none'
  document.body.appendChild(anchor)
  anchor.click()
  document.body.removeChild(anchor)
  URL.revokeObjectURL(url)
}

const errorText = (err: unknown): string => {
  if (err instanceof Error) return err.message
  return 'unknown error'
}

const reportEmbedErrors = (errors: ImageEmbedError[]): void => {
  if (errors.length === 0) return
  const summary = errors
    .map((e) => `page ${e.pageNumber} (image ${e.annotationId}): ${e.reason}`)
    .join('; ')
  const noun = errors.length === 1 ? 'image' : 'images'
  ElMessage.warning(`Skipped ${errors.length} ${noun} during export — ${summary}`)
}

const reportCjkFontErrors = (errors: CjkFontFetchError[]): void => {
  if (errors.length === 0) return
  const summary = errors
    .map((e) => `page ${e.pageNumber} (text ${e.annotationId})`)
    .join('; ')
  const noun = errors.length === 1 ? 'text annotation' : 'text annotations'
  const reason = errors[0]?.reason ?? 'CJK font unavailable'
  ElMessage.warning(
    `Skipped ${errors.length} non-Latin ${noun} — could not load Chinese font (${reason}): ${summary}`
  )
}

const reportWhiteoutDisclosure = (hasWhiteouts: boolean): void => {
  if (!hasWhiteouts) return
  ElMessage.info({
    message:
      '白块仅遮挡显示；原始内容仍存在于源 PDF 内容流中。如需真正删除内容，请使用专业 redaction 工具。',
    duration: 8000,
    showClose: true
  })
}

const finishExport = (
  result: ExportResult,
  fileName: string
): boolean => {
  triggerDownload(result.bytes, fileName)
  reportEmbedErrors(result.imageEmbedErrors)
  reportCjkFontErrors(result.cjkFontFetchErrors)
  reportWhiteoutDisclosure(result.hasWhiteouts)
  return true
}

export const useExport = () => {
  const store = useDocumentStore()

  const baseName = (): string => {
    const first = store.sources[0]?.fileName ?? 'document'
    return stripExtension(first)
  }

  const snapshot = () => ({
    sources: [...store.sources],
    pages: [...store.pages],
    annotations: { ...store.annotations }
  })

  const exportFull = async (fileNameOverride?: string): Promise<boolean> => {
    try {
      const result = await exportToBytes(snapshot())
      return finishExport(result, fileNameOverride ?? `${baseName()}-edited.pdf`)
    } catch (err) {
      ElMessage.error(`Export failed: ${errorText(err)}`)
      return false
    }
  }

  const exportRange = async (
    from: number,
    to: number,
    fileNameOverride?: string
  ): Promise<boolean> => {
    try {
      const result = await exportRangeToBytes(snapshot(), from - 1, to - 1)
      return finishExport(result, fileNameOverride ?? `${baseName()}-pages-${from}-${to}.pdf`)
    } catch (err) {
      ElMessage.error(`Export failed: ${errorText(err)}`)
      return false
    }
  }

  return { exportFull, exportRange }
}
