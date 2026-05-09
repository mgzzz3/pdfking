import type { PDFPageProxy } from 'pdfjs-dist'

export type RenderOptions = {
  scale?: number
  rotation?: number
}

export const renderPageToCanvas = async (
  page: PDFPageProxy,
  canvas: HTMLCanvasElement,
  opts: RenderOptions = {}
): Promise<void> => {
  const scale = opts.scale ?? 1
  const rotation = opts.rotation ?? 0
  const viewport = page.getViewport({ scale, rotation })
  canvas.width = viewport.width
  canvas.height = viewport.height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Cannot acquire 2d canvas context')
  await page.render({ canvasContext: ctx, viewport, canvas }).promise
}
