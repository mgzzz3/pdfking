import { loadPdf } from '@/services/pdf/loader'
import type { PdfSource } from '@/stores/document'

const MAX_FILE_BYTES = 50 * 1024 * 1024

export type ImportRejection = { name: string; reason: string }
export type ImportResult = { accepted: PdfSource[]; rejected: ImportRejection[] }

const isPdfLike = (file: File): boolean =>
  file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')

const errorMessage = (err: unknown): string => {
  if (err instanceof Error) {
    if (/password/i.test(err.message)) {
      return 'password-protected PDFs are not supported'
    }
    return err.message
  }
  return 'failed to open PDF'
}

export const useFileImport = () => {
  const importFiles = async (files: File[]): Promise<ImportResult> => {
    const accepted: PdfSource[] = []
    const rejected: ImportRejection[] = []

    for (const file of files) {
      if (!isPdfLike(file)) {
        rejected.push({ name: file.name, reason: 'not a PDF file' })
        continue
      }
      if (file.size > MAX_FILE_BYTES) {
        rejected.push({
          name: file.name,
          reason: `exceeds the 50 MB import limit (${(file.size / 1024 / 1024).toFixed(1)} MB)`
        })
        continue
      }
      try {
        const bytes = new Uint8Array(await file.arrayBuffer())
        const pdf = await loadPdf(bytes)
        accepted.push({ bytes, pageCount: pdf.pageCount, fileName: file.name })
        await pdf.destroy()
      } catch (err) {
        rejected.push({ name: file.name, reason: errorMessage(err) })
      }
    }

    return { accepted, rejected }
  }

  return { importFiles }
}
