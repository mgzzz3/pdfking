import { vi } from 'vitest'

// jsdom does not implement Element.prototype.scrollIntoView. ThumbnailRail uses it to keep the
// active thumbnail in view; tests spy on this method, which requires it to exist on the prototype.
if (typeof Element.prototype.scrollIntoView !== 'function') {
  Object.defineProperty(Element.prototype, 'scrollIntoView', {
    value: function () {},
    writable: true,
    configurable: true
  })
}

// jsdom 24 does not implement Blob.prototype.arrayBuffer; production code uses it for File reads.
if (typeof Blob.prototype.arrayBuffer !== 'function') {
  Blob.prototype.arrayBuffer = function () {
    return new Promise<ArrayBuffer>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result as ArrayBuffer)
      reader.onerror = () => reject(reader.error)
      reader.readAsArrayBuffer(this)
    })
  }
}

// jsdom does not implement URL.createObjectURL/revokeObjectURL. Tests override these via
// vi.spyOn, which requires the property to exist on the target.
if (typeof URL.createObjectURL !== 'function') {
  Object.defineProperty(URL, 'createObjectURL', {
    value: () => 'blob:test',
    writable: true,
    configurable: true
  })
}
if (typeof URL.revokeObjectURL !== 'function') {
  Object.defineProperty(URL, 'revokeObjectURL', {
    value: () => {},
    writable: true,
    configurable: true
  })
}

// pdfjs-dist v5 references DOMMatrix and Worker at module init. jsdom has neither.
// Tests do not exercise real PDF rendering — that is covered by Playwright e2e against a real
// browser. Globally mock the modules so any test that transitively imports the loader works.

vi.mock('pdfjs-dist', () => ({
  getDocument: vi.fn(() => ({
    promise: Promise.resolve({
      numPages: 0,
      getPage: vi.fn(),
      destroy: vi.fn(async () => {})
    })
  })),
  GlobalWorkerOptions: {} as { workerSrc?: string }
}))

vi.mock('pdfjs-dist/build/pdf.worker.min.mjs?url', () => ({
  default: 'mock://worker'
}))
