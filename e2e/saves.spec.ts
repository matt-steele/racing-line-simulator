// Named saves and autosave survive a reload on every viewport (PREF-2, NFR-2).
import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

test('the track autosaves and comes back after a reload', async ({ page }) => {
  await page.getByRole('button', { name: 'Add element' }).click()
  await page.getByRole('menuitem', { name: 'Chicane' }).click()
  await expect(page.getByRole('region', { name: 'Edit element 4' })).toBeVisible()
  const edited = await page.getByTestId('track-surface').innerHTML()
  // Give autosave its pause, then reload: the same track is drawn.
  await page.waitForTimeout(800)
  await page.reload()
  await expect(page.getByTestId('track-surface')).toBeVisible()
  await expect.poll(() => page.getByTestId('track-surface').innerHTML()).toBe(edited)
})

test('a named save opens again after a reload', async ({ page }) => {
  await page.getByRole('button', { name: 'Menu' }).click()
  await page.getByRole('menuitem', { name: /Saves/ }).click()
  await page.getByRole('textbox', { name: 'Save name' }).fill('Club hairpin')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Open Club hairpin' })).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: 'Menu' }).click()
  await page.getByRole('menuitem', { name: /Saves/ }).click()
  await expect(page.getByRole('button', { name: 'Open Club hairpin' })).toBeVisible()
  // The panel fits on screen and its buttons are big enough to tap.
  const panel = (await page.getByRole('dialog', { name: 'Saves' }).boundingBox())!
  const viewport = page.viewportSize()!
  expect(panel.y + panel.height).toBeLessThanOrEqual(viewport.height + 1)
  const del = (await page.getByRole('button', { name: 'Delete Club hairpin' }).boundingBox())!
  expect(del.height).toBeGreaterThanOrEqual(44)
})
