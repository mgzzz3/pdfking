import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'
import { PDFDocument, decodePDFRawStream } from 'pdf-lib'

const here = dirname(fileURLToPath(import.meta.url))
const pdfFixture = resolve(here, '../fixtures/sample.pdf')

const decodeFirstPageContentStream = async (bytes: Uint8Array): Promise<string> => {
  const reloaded = await PDFDocument.load(bytes)
  const node = reloaded.getPage(0).node
  const contentRefs = node.Contents()
  if (!contentRefs) return ''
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

test('whiteout: drag-create → export bakes a filled rectangle on page 1', async ({ page }) => {
  await page.goto('/')

  const importChooser = page.waitForEvent('filechooser')
  await page.getByTestId('import-button').click()
  const importPicker = await importChooser
  await importPicker.setFiles(pdfFixture)

  await expect(page).toHaveURL(/\/editor$/)
  const layer = page.locator('[data-testid="annotation-layer"]')
  await expect(layer).toBeVisible()

  // Activate the whiteout tool — the fill-color picker should appear.
  await page.getByTestId('annotation-tool-whiteout').click()
  await expect(page.getByTestId('annotation-whiteout-fill')).toBeVisible()

  // Drag a rectangle on the page canvas.
  const layerBox = await layer.boundingBox()
  if (!layerBox) throw new Error('annotation layer not laid out')
  const x1 = layerBox.x + 120
  const y1 = layerBox.y + 120
  const x2 = layerBox.x + 260
  const y2 = layerBox.y + 160
  await page.mouse.move(x1, y1)
  await page.mouse.down()
  await page.mouse.move(x2, y2, { steps: 6 })
  await page.mouse.up()

  // A whiteout annotation root should now be in the DOM.
  const whiteoutRoot = page
    .locator('[data-testid^="whiteout-annotation-"]')
    .filter({
      hasNot: page.locator('[data-testid*="handle"], [data-testid*="delete"]')
    })
    .first()
  await expect(whiteoutRoot).toBeVisible()

  // Export and verify the downloaded PDF contains a fill operator on page 1.
  const downloadPromise = page.waitForEvent('download')
  await page.getByTestId('editor-export-button').click()
  const download = await downloadPromise
  const downloadPath = await download.path()
  expect(downloadPath).toBeTruthy()
  const bytes = await readFile(downloadPath!)
  const exported = await PDFDocument.load(bytes)
  expect(exported.getPageCount()).toBe(3)

  const stream = await decodeFirstPageContentStream(new Uint8Array(bytes))
  // pdf-lib's drawRectangle emits a `cm` translate followed by a path and a fill `f`.
  // The source page has no such operators (only a BT/ET text block), so finding both confirms the
  // whiteout was baked into the export.
  expect(stream).toMatch(/\bcm\b/)
  expect(stream).toMatch(/\bf\b/)
})
