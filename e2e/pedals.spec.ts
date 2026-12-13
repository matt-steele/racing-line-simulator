// M3 end-to-end: switch to the pedal markers and slide the brake point late; the car overcooks
// and a flag shows the time it cost (PREF-5, INP-1, INP-4, NFR-2).
import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  // Start with track editor mode off, where the driving tools live.
  await page.addInitScript(() => localStorage.setItem('rls-ui', JSON.stringify({ state: { editorOn: false, outcomesOpen: true }, version: 1 })))
  await page.goto('/')
  await page.waitForTimeout(300)
})

test('braking at the turn-in point overcooks the corner and costs time (INP-4)', async ({ page }) => {
  // Step 1: the fastest run, then the pedal markers.
  const time = page.locator('.outcomes-time')
  const fastest = await time.textContent()
  await page.getByRole('radio', { name: 'Pedals' }).click()
  await expect(page.getByTestId('pedal-b0-brake')).toBeVisible()
  // Step 2: tap the brake point and slide it as late as it goes, to the turn-in point.
  await page.getByTestId('pedal-b0-brake').click()
  const later = page.getByRole('slider', { name: /Earlier/ })
  await later.fill((await later.getAttribute('max'))!)
  await page.getByRole('button', { name: 'Close marker' }).click()
  await expect(page.getByTestId('overcook-flag')).toHaveText(/\+\d\.\d\d s/)
  expect(await time.textContent()).not.toBe(fastest)
  // Step 3: reset puts the fastest run back.
  await page.getByRole('button', { name: 'Reset pedals' }).click()
  await expect(page.getByTestId('overcook-flag')).toHaveCount(0)
  await expect(time).toHaveText(fastest!)
})
