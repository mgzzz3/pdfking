import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'
import { PDFDocument } from 'pdf-lib'

const here = dirname(fileURLToPath(import.meta.url))
const fixture = resolve(here, '../fixtures/sample.pdf')

test('home → import → edit → export round trip', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('PDF King')).toBeVisible()

  const fileChooserPromise = page.waitForEvent('filechooser')
  await page.getByTestId('import-button').click()
  const fileChooser = await fileChooserPromise
  await fileChooser.setFiles(fixture)

  await expect(page).toHaveURL(/\/editor$/)
  const thumbnails = page.locator('[data-testid^="thumbnail-item-"]')
  await expect(thumbnails).toHaveCount(3)

  await page.getByTestId('thumbnail-action-rotate-0').click()
  await expect(page.getByTestId('thumbnail-item-0')).toHaveAttribute('data-rotation', '90')

  await page.getByTestId('thumbnail-action-delete-1').click()
  await expect(thumbnails).toHaveCount(2)

  await page.getByTestId('annotation-tool-text').click()
  await page.locator('[data-testid="annotation-layer"]').click({ position: { x: 80, y: 80 } })
  const annotationInput = page.locator('.text-annotation__input').first()
  await annotationInput.fill('hello')
  await annotationInput.press('Enter')

  const downloadPromise = page.waitForEvent('download')
  await page.getByTestId('editor-export-button').click()
  const download = await downloadPromise

  const downloadPath = await download.path()
  expect(downloadPath).toBeTruthy()
  const bytes = await readFile(downloadPath!)
  const exported = await PDFDocument.load(bytes)
  expect(exported.getPageCount()).toBe(2)
  expect(exported.getPage(0).getRotation().angle).toBe(90)
})
