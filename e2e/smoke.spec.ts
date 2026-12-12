// Placeholder E2E test (T-008): the app loads on every viewport.
import { expect, test } from '@playwright/test'

test('app loads and shows its title', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Racing Line Simulator' })).toBeVisible()
})
