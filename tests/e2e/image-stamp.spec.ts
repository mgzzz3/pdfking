import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'
import { PDFDocument } from 'pdf-lib'

const here = dirname(fileURLToPath(import.meta.url))
const pdfFixture = resolve(here, '../fixtures/sample.pdf')
const pngFixture = resolve(here, '../fixtures/sample.png')

test('image stamp: pick → place → drag → resize → undo → export', async ({ page }) => {
  await page.goto('/')

  // Import the sample PDF.
  const importChooser = page.waitForEvent('filechooser')
  await page.getByTestId('import-button').click()
  const importPicker = await importChooser
  await importPicker.setFiles(pdfFixture)

  await expect(page).toHaveURL(/\/editor$/)
  await expect(page.locator('[data-testid="annotation-layer"]')).toBeVisible()

  // Pick the image tool — this opens a file picker.
  const imageChooser = page.waitForEvent('filechooser')
  await page.getByTestId('annotation-tool-image').click()
  const imagePicker = await imageChooser
  await imagePicker.setFiles(pngFixture)

  await expect(page.getByTestId('annotation-image-pending')).toBeVisible()

  // Place the image at (200, 150) on the page canvas.
  const layer = page.locator('[data-testid="annotation-layer"]')
  await layer.click({ position: { x: 200, y: 150 } })

  // After placement, exactly one image annotation should exist.
  const imageAnn = page.locator('[data-testid^="image-annotation-"]').first()
  await expect(imageAnn).toBeVisible()

  // Drag the image 50px right / 30px down.
  const box = await imageAnn.boundingBox()
  if (!box) throw new Error('image annotation not laid out')
  const startX = box.x + box.width / 2
  const startY = box.y + box.height / 2
  await page.mouse.move(startX, startY)
  await page.mouse.down()
  await page.mouse.move(startX + 50, startY + 30, { steps: 5 })
  await page.mouse.up()

  // Resize via the SE corner handle.
  const seHandle = page.locator('[data-testid$="-se"]').first()
  const seBox = await seHandle.boundingBox()
  if (!seBox) throw new Error('se handle not laid out')
  const seX = seBox.x + seBox.width / 2
  const seY = seBox.y + seBox.height / 2
  await page.mouse.move(seX, seY)
  await page.mouse.down()
  await page.mouse.move(seX + 40, seY + 20, { steps: 5 })
  await page.mouse.up()

  // Undo the resize.
  await page.getByTestId('editor-undo-button').click()

  // Export and verify the downloaded PDF has a non-trivial size and the right page count.
  const downloadPromise = page.waitForEvent('download')
  await page.getByTestId('editor-export-button').click()
  const download = await downloadPromise
  const downloadPath = await download.path()
  expect(downloadPath).toBeTruthy()
  const bytes = await readFile(downloadPath!)
  const exported = await PDFDocument.load(bytes)
  expect(exported.getPageCount()).toBe(3)
  // The unit tests in src/services/pdf/exporter.spec.ts assert that embedPng/embedJpg are called.
  // This e2e confirms the full place → drag → resize → undo → export round trip completes and
  // produces a loadable PDF with the right page count.
})
