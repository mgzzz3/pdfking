import { expect, test } from '@playwright/test'

test('home page shows the PDF King title', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('PDF King')).toBeVisible()
})
