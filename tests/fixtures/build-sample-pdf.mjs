import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'

const here = dirname(fileURLToPath(import.meta.url))
const pdfPath = resolve(here, 'sample.pdf')
const pngPath = resolve(here, 'sample.png')

mkdirSync(here, { recursive: true })

if (!existsSync(pdfPath)) {
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  for (let i = 1; i <= 3; i++) {
    const page = doc.addPage([400, 300])
    page.drawText(`Page ${i}`, { x: 50, y: 230, size: 36, font, color: rgb(0, 0, 0) })
  }
  const bytes = await doc.save()
  writeFileSync(pdfPath, bytes)
  console.log(`Wrote ${pdfPath} (${bytes.length} bytes)`)
}

if (!existsSync(pngPath)) {
  // Canonical 1x1 opaque white PNG, well-formed for both browser createImageBitmap and pdf-lib embedPng.
  const pngB64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg=='
  const pngBytes = Buffer.from(pngB64, 'base64')
  writeFileSync(pngPath, pngBytes)
  console.log(`Wrote ${pngPath} (${pngBytes.length} bytes)`)
}
