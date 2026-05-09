import type { PDFPageProxy } from 'pdfjs-dist'
import { loadPdf, type LoadedPdf } from '@/services/pdf/loader'
import { renderPageToCanvas } from '@/services/pdf/renderer'
import type { PdfSource } from '@/stores/document'

const cache = new WeakMap<Uint8Array, Promise<LoadedPdf>>()

const getDoc = (source: PdfSource): Promise<LoadedPdf> => {
  let cached = cache.get(source.bytes)
  if (!cached) {
    cached = loadPdf(source.bytes)
    cache.set(source.bytes, cached)
  }
  return cached
}

export const usePdfRenderer = () => {
  const getPage = async (
    source: PdfSource,
    sourcePageIndex: number
  ): Promise<PDFPageProxy> => {
    const doc = await getDoc(source)
    return doc.getPage(sourcePageIndex)
  }

  const renderToCanvas = async (
    source: PdfSource,
    sourcePageIndex: number,
    canvas: HTMLCanvasElement,
    rotation = 0,
    scale = 1
  ): Promise<void> => {
    const page = await getPage(source, sourcePageIndex)
    await renderPageToCanvas(page, canvas, { scale, rotation })
  }

  return { renderToCanvas, getPage }
}
