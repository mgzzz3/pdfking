import * as pdfjs from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import type { PDFPageProxy } from 'pdfjs-dist'

let initialized = false
const ensureWorker = (): void => {
  if (initialized) return
  initialized = true
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
}

export type LoadedPdf = {
  pageCount: number
  getPage(index: number): Promise<PDFPageProxy>
  destroy(): Promise<void>
}

export const loadPdf = async (bytes: Uint8Array): Promise<LoadedPdf> => {
  ensureWorker()
  // pdfjs transfers the ArrayBuffer to its Web Worker, which detaches the caller's view.
  // Always pass a fresh copy so the original bytes survive for re-rendering and export.
  const data = new Uint8Array(bytes)
  const doc = await pdfjs.getDocument({ data }).promise
  return {
    pageCount: doc.numPages,
    getPage: (index: number) => doc.getPage(index + 1),
    destroy: () => doc.destroy()
  }
}
