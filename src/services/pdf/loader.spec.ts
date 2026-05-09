import { describe, expect, it, vi } from 'vitest'

vi.mock('pdfjs-dist', () => ({
  getDocument: vi.fn(() => ({
    promise: Promise.resolve({
      numPages: 3,
      getPage: vi.fn(async (n: number) => ({ _pageNumber: n })),
      destroy: vi.fn(async () => {})
    })
  })),
  GlobalWorkerOptions: {} as { workerSrc?: string }
}))

vi.mock('pdfjs-dist/build/pdf.worker.min.mjs?url', () => ({
  default: 'mock://worker'
}))

const { loadPdf } = await import('./loader')

describe('loadPdf', () => {
  it('returns a wrapper exposing pageCount', async () => {
    const result = await loadPdf(new Uint8Array([0x25, 0x50, 0x44, 0x46]))
    expect(result.pageCount).toBe(3)
  })

  it('translates 0-based page index to pdfjs 1-based', async () => {
    const result = await loadPdf(new Uint8Array([0x25, 0x50, 0x44, 0x46]))
    const page = (await result.getPage(0)) as unknown as { _pageNumber: number }
    expect(page._pageNumber).toBe(1)
  })
})
