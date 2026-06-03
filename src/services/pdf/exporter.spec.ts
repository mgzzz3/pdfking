import { PDFDocument, StandardFonts, decodePDFRawStream, rgb } from 'pdf-lib'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { exportRangeToBytes, exportToBytes, type ExportInput } from './exporter'
import type {
  DrawAnnotation,
  ImageAnnotation,
  PdfSource,
  TextAnnotation,
  WhiteoutAnnotation
} from '@/stores/document'

const decodePageContentStream = async (bytes: Uint8Array, pageIndex: number): Promise<string> => {
  const reloaded = await PDFDocument.load(bytes)
  const node = reloaded.getPage(pageIndex).node
  const contentRefs = node.Contents()
  if (!contentRefs) return ''
  // Contents may be a single stream or an array of streams.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const refs = (contentRefs as any).array ?? [contentRefs]
  let combined = ''
  for (const ref of refs) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const stream = reloaded.context.lookup(ref) as any
    const decoded = decodePDFRawStream(stream).decode()
    combined += new TextDecoder('latin1').decode(decoded) + '\n'
  }
  return combined
}

const buildSamplePdf = async (): Promise<Uint8Array> => {
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  for (let i = 1; i <= 3; i++) {
    const page = doc.addPage([400, 300])
    page.drawText(`Page ${i}`, { x: 50, y: 230, size: 36, font, color: rgb(0, 0, 0) })
  }
  return doc.save()
}

const pageRef = (id: string, sourcePageIndex: number, rotation: 0 | 90 | 180 | 270 = 0) => ({
  id,
  sourceIndex: 0,
  sourcePageIndex,
  rotation
})

describe('exporter', () => {
  let source: PdfSource

  beforeAll(async () => {
    const bytes = await buildSamplePdf()
    source = { bytes, pageCount: 3, fileName: 'sample.pdf' }
  })

  it('exports the document in store order', async () => {
    const input: ExportInput = {
      sources: [source],
      pages: [pageRef('p1', 0), pageRef('p2', 1), pageRef('p3', 2)],
      annotations: {}
    }
    const { bytes } = await exportToBytes(input)
    const reloaded = await PDFDocument.load(bytes)
    expect(reloaded.getPageCount()).toBe(3)
  })

  it('honors per-page rotation additively', async () => {
    const input: ExportInput = {
      sources: [source],
      pages: [pageRef('p1', 0, 90)],
      annotations: {}
    }
    const { bytes } = await exportToBytes(input)
    const reloaded = await PDFDocument.load(bytes)
    expect(reloaded.getPage(0).getRotation().angle).toBe(90)
  })

  it('skips pages not in the page list', async () => {
    const input: ExportInput = {
      sources: [source],
      pages: [pageRef('p2', 1)],
      annotations: {}
    }
    const { bytes } = await exportToBytes(input)
    const reloaded = await PDFDocument.load(bytes)
    expect(reloaded.getPageCount()).toBe(1)
  })

  it('bakes a text annotation into the page (output is valid and larger than the empty export)', async () => {
    const baseInput: ExportInput = {
      sources: [source],
      pages: [pageRef('p1', 0)],
      annotations: {}
    }
    const annotation: TextAnnotation = {
      id: 'a1',
      kind: 'text',
      x: 100,
      y: 100,
      text: 'HELLO',
      fontSize: 24,
      color: '#ff0000'
    }
    const annotatedInput: ExportInput = {
      ...baseInput,
      annotations: { p1: [annotation] }
    }
    const baseResult = await exportToBytes(baseInput)
    const annotatedResult = await exportToBytes(annotatedInput)
    const reloaded = await PDFDocument.load(annotatedResult.bytes)
    expect(reloaded.getPageCount()).toBe(1)
    // Content streams are gzipped, so we cannot grep for "HELLO" — but the annotated output must
    // contain extra drawing instructions (and the embedded Helvetica font), so its bytes are larger.
    expect(annotatedResult.bytes.length).toBeGreaterThan(baseResult.bytes.length)
  })

  it('emits a Tm operator at the annotation position and a Tj for the text', async () => {
    const annotation: TextAnnotation = {
      id: 'a1',
      kind: 'text',
      x: 73,
      y: 211,
      text: 'OK',
      fontSize: 18,
      color: '#000000'
    }
    const input: ExportInput = {
      sources: [source],
      pages: [pageRef('p1', 0)],
      annotations: { p1: [annotation] }
    }
    const result = await exportToBytes(input)
    const stream = await decodePageContentStream(result.bytes, 0)
    expect(stream).toMatch(/1 0 0 1 73 211 Tm/)
    // 'OK' = 0x4F 0x4B
    expect(stream).toMatch(/<4F4B>\s*Tj/i)
  })

  it('emits draw stroke operators at the stored PDF user-space coordinates (not flipped off-page)', async () => {
    const annotation: DrawAnnotation = {
      id: 'd1',
      kind: 'draw',
      pathSvg: 'M50 200 L150 220',
      color: '#ff0000',
      strokeWidth: 2
    }
    const input: ExportInput = {
      sources: [source],
      pages: [pageRef('p1', 0)],
      annotations: { p1: [annotation] }
    }
    const result = await exportToBytes(input)
    const stream = await decodePageContentStream(result.bytes, 0)
    // pdf-lib's drawSvgPath emits a "1 0 0 -1 0 0 cm" y-flip in the CTM, then writes the path literal.
    // To compensate we negate y in the path before passing it in. The combined effect is that the
    // stroke lands at y = +200 / +220 in PDF user-space (visible on a 300pt-tall page) rather than
    // at y = -200 / -220 (off the page).
    expect(stream).toMatch(/1 0 0 -1 0 0 cm/)
    expect(stream).toMatch(/50 -200 m/)
    expect(stream).toMatch(/150 -220 l/)
    expect(stream).toMatch(/\bS\b/) // stroke operator
  })

  it('regression: a draw path stored in PDF user-space y is NOT drawn off-page', async () => {
    // Defends against the pre-fix behavior where a path with positive y values was drawn at
    // negative PDF y (off the page). The CTM y-flip plus negated path y must yield positive PDF y.
    const annotation: DrawAnnotation = {
      id: 'd1',
      kind: 'draw',
      pathSvg: 'M10 100 L20 150',
      color: '#000000',
      strokeWidth: 1
    }
    const input: ExportInput = {
      sources: [source],
      pages: [pageRef('p1', 0)],
      annotations: { p1: [annotation] }
    }
    const result = await exportToBytes(input)
    const stream = await decodePageContentStream(result.bytes, 0)
    // The literal path y values in the stream must be negative (so that the y-flip CTM maps them to positive PDF y).
    expect(stream).toMatch(/10 -100 m/)
    expect(stream).toMatch(/20 -150 l/)
  })

  it('exports non-Latin-1 text via the lazily fetched CJK font', async () => {
    // The CJK font module reads `fetch` lazily; stub it before this test triggers a fetch.
    const realFetch = globalThis.fetch
    const { readFileSync } = await import('node:fs')
    const { resolve } = await import('node:path')
    const fontBytes = readFileSync(resolve(process.cwd(), 'tests/fixtures/cjk-test.ttf'))
    const fetchSpy = vi
      .fn()
      .mockResolvedValue({
        ok: true,
        status: 200,
        statusText: 'OK',
        arrayBuffer: async () => fontBytes.buffer.slice(
          fontBytes.byteOffset,
          fontBytes.byteOffset + fontBytes.byteLength
        )
      } as Response)
    vi.stubGlobal('fetch', fetchSpy)
    const { __resetCjkFontCacheForTests } = await import('./cjkFont')
    __resetCjkFontCacheForTests()

    const annotation: TextAnnotation = {
      id: 'a1',
      kind: 'text',
      x: 100,
      y: 100,
      text: '你好',
      fontSize: 24,
      color: '#000000'
    }
    const input: ExportInput = {
      sources: [source],
      pages: [pageRef('p1', 0)],
      annotations: { p1: [annotation] }
    }
    const result = await exportToBytes(input)
    expect(result.cjkFontFetchErrors).toHaveLength(0)
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    const reloaded = await PDFDocument.load(result.bytes)
    expect(reloaded.getPageCount()).toBe(1)

    vi.unstubAllGlobals()
    globalThis.fetch = realFetch
    __resetCjkFontCacheForTests()
  })

  it('does not fetch the CJK font when all text annotations are Latin-1', async () => {
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)
    const { __resetCjkFontCacheForTests } = await import('./cjkFont')
    __resetCjkFontCacheForTests()
    const annotation: TextAnnotation = {
      id: 'a1',
      kind: 'text',
      x: 100,
      y: 100,
      text: 'Hello',
      fontSize: 24,
      color: '#000000'
    }
    const input: ExportInput = {
      sources: [source],
      pages: [pageRef('p1', 0)],
      annotations: { p1: [annotation] }
    }
    const result = await exportToBytes(input)
    expect(result.cjkFontFetchErrors).toHaveLength(0)
    expect(fetchSpy).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
    __resetCjkFontCacheForTests()
  })

  it('isolates a CJK font fetch failure: skips the affected annotation, continues with the rest', async () => {
    const fetchSpy = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))
    vi.stubGlobal('fetch', fetchSpy)
    const { __resetCjkFontCacheForTests } = await import('./cjkFont')
    __resetCjkFontCacheForTests()
    const cjk: TextAnnotation = {
      id: 'cjk1',
      kind: 'text',
      x: 100,
      y: 100,
      text: '你好',
      fontSize: 24,
      color: '#000000'
    }
    const latin: TextAnnotation = {
      id: 'latin1',
      kind: 'text',
      x: 100,
      y: 200,
      text: 'Hello',
      fontSize: 24,
      color: '#000000'
    }
    const input: ExportInput = {
      sources: [source],
      pages: [pageRef('p1', 0)],
      annotations: { p1: [cjk, latin] }
    }
    const result = await exportToBytes(input)
    expect(result.cjkFontFetchErrors).toHaveLength(1)
    expect(result.cjkFontFetchErrors[0]?.annotationId).toBe('cjk1')
    expect(result.cjkFontFetchErrors[0]?.pageNumber).toBe(1)
    // Latin annotation is still baked in; PDF still loads.
    const reloaded = await PDFDocument.load(result.bytes)
    expect(reloaded.getPageCount()).toBe(1)
    const stream = await decodePageContentStream(result.bytes, 0)
    expect(stream).toMatch(/<48656C6C6F>\s*Tj/i) // "Hello"
    vi.unstubAllGlobals()
    __resetCjkFontCacheForTests()
  })

  it('exports a contiguous range', async () => {
    const input: ExportInput = {
      sources: [source],
      pages: [pageRef('p1', 0), pageRef('p2', 1), pageRef('p3', 2)],
      annotations: {}
    }
    const { bytes } = await exportRangeToBytes(input, 1, 2)
    const reloaded = await PDFDocument.load(bytes)
    expect(reloaded.getPageCount()).toBe(2)
  })

  it('rejects invalid ranges', async () => {
    const input: ExportInput = {
      sources: [source],
      pages: [pageRef('p1', 0), pageRef('p2', 1), pageRef('p3', 2)],
      annotations: {}
    }
    await expect(exportRangeToBytes(input, 2, 1)).rejects.toThrow()
    await expect(exportRangeToBytes(input, 0, 5)).rejects.toThrow()
  })

  describe('image annotations', () => {
    let pngBytes: Uint8Array
    let jpegBytes: Uint8Array

    beforeAll(async () => {
      // Build a minimal valid PNG and JPEG via pdf-lib's own embed roundtrip — generate, then
      // export bytes. Easier: synthesize a 2×2 PNG and JPEG by hand so we don't depend on canvas.
      // Use known-good base64 fixtures instead.
      // 2x2 transparent PNG
      const png =
        'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFElEQVR4nGP8//8/AzbAxIAFDFwhAB7+Aw+kxwl7AAAAAElFTkSuQmCC'
      // 1x1 white JPEG
      const jpg =
        '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/wAARCAABAAEDAREAAhEBAxEB/8QAFAABAAAAAAAAAAAAAAAAAAAACv/EABQBAQAAAAAAAAAAAAAAAAAAAAj/2gAMAwEAAhADEAAAARyf/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABBQJ//8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAgBAwEBPwF//8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAgBAgEBPwF//8QAFBABAQAAAAAAAAAAAAAAAAAAACD/2gAIAQEABj8Cf//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAT8hf//aAAwDAQACAAMAAAAQH//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQMBAT8Qf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQIBAT8Qf//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAT8Qf//Z'
      const decode = (b64: string): Uint8Array => {
        const bin = atob(b64)
        const out = new Uint8Array(bin.length)
        for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
        return out
      }
      pngBytes = decode(png)
      jpegBytes = decode(jpg)
    })

    const imgAnn = (overrides: Partial<ImageAnnotation> = {}): ImageAnnotation => ({
      id: 'i1',
      kind: 'image',
      bytes: pngBytes,
      mimeType: 'image/png',
      naturalWidth: 2,
      naturalHeight: 2,
      x: 50,
      y: 50,
      w: 100,
      h: 100,
      rotation: 0,
      ...overrides
    })

    it('bakes a PNG image annotation via embedPng and produces a valid PDF', async () => {
      const input: ExportInput = {
        sources: [source],
        pages: [pageRef('p1', 0)],
        annotations: { p1: [imgAnn()] }
      }
      const result = await exportToBytes(input)
      expect(result.imageEmbedErrors).toHaveLength(0)
      const reloaded = await PDFDocument.load(result.bytes)
      expect(reloaded.getPageCount()).toBe(1)
    })

    it('bakes a JPEG image annotation via embedJpg', async () => {
      const input: ExportInput = {
        sources: [source],
        pages: [pageRef('p1', 0)],
        annotations: {
          p1: [imgAnn({ id: 'j1', bytes: jpegBytes, mimeType: 'image/jpeg' })]
        }
      }
      const result = await exportToBytes(input)
      expect(result.imageEmbedErrors).toHaveLength(0)
      const reloaded = await PDFDocument.load(result.bytes)
      expect(reloaded.getPageCount()).toBe(1)
    })

    it('embeds the same buffer reference once even when used by multiple annotations', async () => {
      const embedSpy = vi.spyOn(PDFDocument.prototype, 'embedPng')
      try {
        const sharedBytes = pngBytes
        const input: ExportInput = {
          sources: [source],
          pages: [pageRef('p1', 0), pageRef('p2', 1)],
          annotations: {
            p1: [imgAnn({ id: 'a', bytes: sharedBytes }), imgAnn({ id: 'b', bytes: sharedBytes })],
            p2: [imgAnn({ id: 'c', bytes: sharedBytes })]
          }
        }
        await exportToBytes(input)
        expect(embedSpy).toHaveBeenCalledTimes(1)
      } finally {
        embedSpy.mockRestore()
      }
    })

    it('isolates an embed failure to a single annotation, the rest of the export succeeds', async () => {
      const badBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) // PNG header but no body
      const input: ExportInput = {
        sources: [source],
        pages: [pageRef('p1', 0)],
        annotations: {
          p1: [
            imgAnn({ id: 'good', bytes: pngBytes }),
            imgAnn({ id: 'bad', bytes: badBytes })
          ]
        }
      }
      const result = await exportToBytes(input)
      expect(result.imageEmbedErrors).toHaveLength(1)
      expect(result.imageEmbedErrors[0]?.annotationId).toBe('bad')
      expect(result.imageEmbedErrors[0]?.pageNumber).toBe(1)
      const reloaded = await PDFDocument.load(result.bytes)
      expect(reloaded.getPageCount()).toBe(1)
    })

    it('composes image rotation with page rotation without erroring', async () => {
      const input: ExportInput = {
        sources: [source],
        pages: [pageRef('p1', 0, 90)],
        annotations: { p1: [imgAnn({ rotation: 45 })] }
      }
      const result = await exportToBytes(input)
      expect(result.imageEmbedErrors).toHaveLength(0)
      const reloaded = await PDFDocument.load(result.bytes)
      expect(reloaded.getPage(0).getRotation().angle).toBe(90)
    })
  })

  describe('whiteout annotations', () => {
    const whiteoutAnn = (overrides: Partial<WhiteoutAnnotation> = {}): WhiteoutAnnotation => ({
      id: 'wo1',
      kind: 'whiteout',
      x: 50,
      y: 100,
      w: 80,
      h: 14,
      fill: '#FFFFFF',
      ...overrides
    })

    it('bakes a whiteout as a filled rectangle at the stored coordinates', async () => {
      const input: ExportInput = {
        sources: [source],
        pages: [pageRef('p1', 0)],
        annotations: { p1: [whiteoutAnn({ x: 50, y: 100, w: 80, h: 14 })] }
      }
      const result = await exportToBytes(input)
      const stream = await decodePageContentStream(result.bytes, 0)
      // pdf-lib's drawRectangle emits a translate (cm) to the rect origin, then a path
      // of the rect dimensions, then a fill operator.
      expect(stream).toMatch(/1 0 0 1 50 100 cm/)
      expect(stream).toMatch(/0 14 l/)
      expect(stream).toMatch(/80 14 l/)
      expect(stream).toMatch(/80 0 l/)
      expect(stream).toMatch(/\bf\b/) // fill operator
    })

    it('round-trips the fill color through hex→RGB conversion', async () => {
      const input: ExportInput = {
        sources: [source],
        pages: [pageRef('p1', 0)],
        annotations: { p1: [whiteoutAnn({ fill: '#FFCC00' })] }
      }
      const result = await exportToBytes(input)
      const stream = await decodePageContentStream(result.bytes, 0)
      // #FFCC00 → r=1, g=0.8, b=0; pdf-lib emits `1 0.8 0 rg` (non-stroking color)
      expect(stream).toMatch(/1\s+0\.8\s+0\s+rg/)
    })

    it('exposes hasWhiteouts=true on the export result when any page has a whiteout', async () => {
      const input: ExportInput = {
        sources: [source],
        pages: [pageRef('p1', 0)],
        annotations: { p1: [whiteoutAnn()] }
      }
      const result = await exportToBytes(input)
      expect(result.hasWhiteouts).toBe(true)
    })

    it('exposes hasWhiteouts=false when no whiteouts exist', async () => {
      const input: ExportInput = {
        sources: [source],
        pages: [pageRef('p1', 0)],
        annotations: {}
      }
      const result = await exportToBytes(input)
      expect(result.hasWhiteouts).toBe(false)
    })

    it('draws a whiteout *before* a text annotation that follows it in the array (text on top)', async () => {
      const whiteout: WhiteoutAnnotation = {
        id: 'wo1',
        kind: 'whiteout',
        x: 50,
        y: 100,
        w: 100,
        h: 20,
        fill: '#FFFFFF'
      }
      const text: TextAnnotation = {
        id: 'tx1',
        kind: 'text',
        x: 55,
        y: 105,
        text: 'NEW',
        fontSize: 16,
        color: '#000000'
      }
      const input: ExportInput = {
        sources: [source],
        pages: [pageRef('p1', 0)],
        annotations: { p1: [whiteout, text] }
      }
      const result = await exportToBytes(input)
      const stream = await decodePageContentStream(result.bytes, 0)
      const rectIdx = stream.search(/1 0 0 1 50 100 cm/)
      // 'NEW' = 0x4E 0x45 0x57
      const tjIdx = stream.search(/<4E4557>\s*Tj/i)
      expect(rectIdx).toBeGreaterThanOrEqual(0)
      expect(tjIdx).toBeGreaterThanOrEqual(0)
      expect(rectIdx).toBeLessThan(tjIdx)
    })
  })
})
