import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'
import { PDFDocument } from 'pdf-lib'

const here = dirname(fileURLToPath(import.meta.url))
const pdfFixture = resolve(here, '../fixtures/sample.pdf')
const fontFixture = resolve(here, '../fixtures/cjk-test.ttf')

test('CJK text: type Chinese → commit → export bakes via fetched font', async ({ page }) => {
  // Intercept the CDN font request and serve the local TTF fixture so this test does not depend
  // on the public CDN. The unit tests in src/services/pdf/cjkFont.spec.ts cover the real fetch path.
  let fontFetches = 0
  await page.route(/cdn\.jsdelivr\.net\/.*\.(otf|ttf)$/i, async (route) => {
    fontFetches += 1
    const body = await readFile(fontFixture)
    await route.fulfill({
      status: 200,
      contentType: 'font/otf',
      body
    })
  })

  await page.goto('/')
  const importChooser = page.waitForEvent('filechooser')
  await page.getByTestId('import-button').click()
  const importPicker = await importChooser
  await importPicker.setFiles(pdfFixture)

  await expect(page).toHaveURL(/\/editor$/)
  await expect(page.locator('[data-testid="annotation-layer"]')).toBeVisible()

  // Place a text annotation, type Chinese, commit on Enter.
  await page.getByTestId('annotation-tool-text').click()
  await page.locator('[data-testid="annotation-layer"]').click({ position: { x: 80, y: 80 } })
  const annotationInput = page.locator('.text-annotation__input').first()
  await annotationInput.fill('你好世界')
  await annotationInput.press('Enter')

  // The annotation should be committed (input gone, span shown). No error toast.
  const annotationSpan = page.locator('.text-annotation__text').first()
  await expect(annotationSpan).toHaveText('你好世界')

  // Export.
  const downloadPromise = page.waitForEvent('download')
  await page.getByTestId('editor-export-button').click()
  const download = await downloadPromise
  const downloadPath = await download.path()
  expect(downloadPath).toBeTruthy()
  const bytes = await readFile(downloadPath!)

  const exported = await PDFDocument.load(bytes)
  expect(exported.getPageCount()).toBe(3)

  // The CDN was hit exactly once for the CJK font (intercepted and served by the route handler).
  expect(fontFetches).toBe(1)

  // The unit tests in src/services/pdf/exporter.spec.ts assert that the CJK font is actually
  // embedded into the document. Here we just confirm the integration: the editor accepted CJK
  // input, the export hit the CDN once, and produced a loadable PDF with the right page count.
})
