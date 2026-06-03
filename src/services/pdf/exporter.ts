import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib'
import type { PDFFont, PDFImage, PDFPage } from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'
import { loadCjkFontBytes } from './cjkFont'
import type {
  Annotation,
  ImageAnnotation,
  PageRef,
  PdfSource,
  Rotation,
  TextAnnotation
} from '@/stores/document'

export type ExportInput = {
  sources: PdfSource[]
  pages: PageRef[]
  annotations: Record<string, Annotation[]>
}

export type ImageEmbedError = {
  pageNumber: number
  annotationId: string
  reason: string
}

export type CjkFontFetchError = {
  pageNumber: number
  annotationId: string
  reason: string
}

export type ExportResult = {
  bytes: Uint8Array
  imageEmbedErrors: ImageEmbedError[]
  cjkFontFetchErrors: CjkFontFetchError[]
  hasWhiteouts: boolean
}

const hexToRgb = (hex: string): { r: number; g: number; b: number } => {
  const match = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex)
  if (!match) return { r: 0, g: 0, b: 0 }
  return {
    r: parseInt(match[1] ?? '0', 16) / 255,
    g: parseInt(match[2] ?? '0', 16) / 255,
    b: parseInt(match[3] ?? '0', 16) / 255
  }
}

const additiveRotation = (original: number, addition: Rotation): number =>
  (((original + addition) % 360) + 360) % 360

const containsNonLatin1 = (text: string): boolean => {
  for (let i = 0; i < text.length; i++) {
    if (text.charCodeAt(i) > 0xff) return true
  }
  return false
}

const errorText = (err: unknown): string => {
  if (err instanceof Error) return err.message
  return 'unknown error'
}

export const exportToBytes = async (input: ExportInput): Promise<ExportResult> =>
  exportPagesToBytes(input, input.pages)

export const exportRangeToBytes = async (
  input: ExportInput,
  fromIndex: number,
  toIndex: number
): Promise<ExportResult> => {
  if (fromIndex < 0 || toIndex >= input.pages.length || fromIndex > toIndex) {
    throw new Error(`Invalid range ${fromIndex}-${toIndex} for ${input.pages.length} pages`)
  }
  const slice = input.pages.slice(fromIndex, toIndex + 1)
  return exportPagesToBytes(input, slice)
}

const collectUniqueImageBuffers = (
  input: ExportInput,
  pages: PageRef[]
): ImageAnnotation[] => {
  const seen = new Set<Uint8Array>()
  const out: ImageAnnotation[] = []
  for (const pageRef of pages) {
    for (const ann of input.annotations[pageRef.id] ?? []) {
      if (ann.kind !== 'image') continue
      if (seen.has(ann.bytes)) continue
      seen.add(ann.bytes)
      out.push(ann)
    }
  }
  return out
}

const hasNonLatin1TextAnnotation = (input: ExportInput, pages: PageRef[]): boolean => {
  for (const pageRef of pages) {
    for (const ann of input.annotations[pageRef.id] ?? []) {
      if (ann.kind === 'text' && containsNonLatin1(ann.text)) return true
    }
  }
  return false
}

const hasAnyWhiteout = (input: ExportInput, pages: PageRef[]): boolean => {
  for (const pageRef of pages) {
    for (const ann of input.annotations[pageRef.id] ?? []) {
      if (ann.kind === 'whiteout') return true
    }
  }
  return false
}

const exportPagesToBytes = async (
  input: ExportInput,
  pagesToInclude: PageRef[]
): Promise<ExportResult> => {
  const sourceDocs = await Promise.all(
    input.sources.map((s) => PDFDocument.load(s.bytes))
  )
  const out = await PDFDocument.create()
  const helvetica = await out.embedFont(StandardFonts.Helvetica)

  // Lazily fetch + embed the CJK Unicode font, only when at least one text annotation needs it.
  let cjkFont: PDFFont | null = null
  let cjkFontFetchReason: string | null = null
  if (hasNonLatin1TextAnnotation(input, pagesToInclude)) {
    try {
      const fontBytes = await loadCjkFontBytes()
      out.registerFontkit(fontkit)
      // subset:false (full embed) is required: pdf-lib's CFF subsetting writes a CIDFontType0C
      // FontFile3, which several common viewers render as blank glyphs. Full embedding converts
      // the OTF outlines to a CIDFontType2 (TrueType) FontFile2, which renders universally. The
      // trade-off is per-export PDF size (the ~8 MB Noto Sans SC OTF is embedded into each export
      // that contains non-Latin text); future work can swap in a TTF-source font once available.
      cjkFont = await out.embedFont(fontBytes, { subset: false })
    } catch (err) {
      cjkFontFetchReason = errorText(err)
    }
  }

  // Pre-embed unique image buffers, deduped by reference identity.
  const imageRegistry = new Map<Uint8Array, PDFImage>()
  const failedBuffers = new Map<Uint8Array, string>()
  for (const ann of collectUniqueImageBuffers(input, pagesToInclude)) {
    try {
      const embedded =
        ann.mimeType === 'image/png'
          ? await out.embedPng(ann.bytes)
          : await out.embedJpg(ann.bytes)
      imageRegistry.set(ann.bytes, embedded)
    } catch (err) {
      failedBuffers.set(ann.bytes, errorText(err))
    }
  }

  const imageEmbedErrors: ImageEmbedError[] = []
  const cjkFontFetchErrors: CjkFontFetchError[] = []
  let pageCounter = 0

  for (const pageRef of pagesToInclude) {
    const sourceDoc = sourceDocs[pageRef.sourceIndex]
    if (!sourceDoc) {
      throw new Error(`Source ${pageRef.sourceIndex} not loaded`)
    }
    const [copied] = await out.copyPages(sourceDoc, [pageRef.sourcePageIndex])
    if (!copied) continue

    const originalRotation = copied.getRotation().angle
    copied.setRotation(degrees(additiveRotation(originalRotation, pageRef.rotation)))

    out.addPage(copied)
    pageCounter += 1
    const addedPage = out.getPage(out.getPageCount() - 1)

    for (const ann of input.annotations[pageRef.id] ?? []) {
      if (ann.kind === 'image') {
        const failure = failedBuffers.get(ann.bytes)
        if (failure) {
          imageEmbedErrors.push({
            pageNumber: pageCounter,
            annotationId: ann.id,
            reason: failure
          })
          continue
        }
        const embedded = imageRegistry.get(ann.bytes)
        if (!embedded) continue
        try {
          addedPage.drawImage(embedded, {
            x: ann.x,
            y: ann.y,
            width: ann.w,
            height: ann.h,
            rotate: degrees(ann.rotation)
          })
        } catch (err) {
          imageEmbedErrors.push({
            pageNumber: pageCounter,
            annotationId: ann.id,
            reason: errorText(err)
          })
        }
        continue
      }
      if (ann.kind === 'text' && containsNonLatin1(ann.text)) {
        if (!cjkFont) {
          cjkFontFetchErrors.push({
            pageNumber: pageCounter,
            annotationId: ann.id,
            reason: cjkFontFetchReason ?? 'CJK font unavailable'
          })
          continue
        }
        bakeTextAnnotation(addedPage, ann, cjkFont)
        continue
      }
      bakeAnnotation(addedPage, ann, helvetica)
    }
  }

  const bytes = await out.save()
  return {
    bytes,
    imageEmbedErrors,
    cjkFontFetchErrors,
    hasWhiteouts: hasAnyWhiteout(input, pagesToInclude)
  }
}

const bakeTextAnnotation = (page: PDFPage, ann: TextAnnotation, font: PDFFont): void => {
  const { r, g, b } = hexToRgb(ann.color)
  page.drawText(ann.text, {
    x: ann.x,
    y: ann.y,
    size: ann.fontSize,
    font,
    color: rgb(r, g, b)
  })
}

const bakeAnnotation = (page: PDFPage, ann: Annotation, helvetica: PDFFont): void => {
  switch (ann.kind) {
    case 'text': {
      // Non-Latin-1 text is routed to bakeTextAnnotation with the CJK font in exportPagesToBytes.
      bakeTextAnnotation(page, ann, helvetica)
      return
    }
    case 'highlight': {
      const { r, g, b } = hexToRgb(ann.color)
      page.drawRectangle({
        x: ann.x,
        y: ann.y,
        width: ann.w,
        height: ann.h,
        color: rgb(r, g, b),
        opacity: ann.opacity
      })
      return
    }
    case 'draw': {
      const { r, g, b } = hexToRgb(ann.color)
      // pdf-lib's drawSvgPath applies a (1, -1) scale to the path because SVG y is opposite to PDF y.
      // Our paths are already stored in PDF user-space (y-up), so negate y to undo that flip.
      const yUpPath = ann.pathSvg.replace(
        /([ML])\s*(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/g,
        (_match, cmd: string, xs: string, ys: string) => `${cmd}${xs} ${-parseFloat(ys)}`
      )
      page.drawSvgPath(yUpPath, {
        x: 0,
        y: 0,
        borderColor: rgb(r, g, b),
        borderWidth: ann.strokeWidth
      })
      return
    }
    case 'image': {
      // Image baking is handled in exportPagesToBytes (it needs the registry of pre-embedded images).
      return
    }
    case 'whiteout': {
      const { r, g, b } = hexToRgb(ann.fill)
      page.drawRectangle({
        x: ann.x,
        y: ann.y,
        width: ann.w,
        height: ann.h,
        color: rgb(r, g, b),
        opacity: 1,
        borderWidth: 0
      })
      return
    }
  }
}
