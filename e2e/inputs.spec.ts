// M3 end-to-end: switch to Inputs, slide the first brake ribbon's start well past its spot; the
// ghost line leaves the planned line and the time goes up; reset puts it back (PREF-5, INP-1, INP-4, NFR-2).
import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  // Start with track editor mode off, where the driving tools live.
  await page.addInitScript(() => localStorage.setItem('rls-ui', JSON.stringify({ state: { editorOn: false, outcomesOpen: true }, version: 1 })))
  await page.goto('/')
  await page.waitForTimeout(300)
})

test('braking well past the brake spot runs the ghost wide and costs time (INP-4)', async ({ page }) => {
  // Step 1: the optimal time, then the input ribbons, each circle showing its value.
  const time = page.getByTestId('outcome-time')
  const optimal = Number(await time.textContent())
  await page.getByRole('radio', { name: 'Inputs' }).click()
  await expect(page.getByTestId('ribbon-b0-start')).toHaveText(/^\d+$/)
  await expect(page.getByTestId('ribbon-t0-end')).toHaveText('100')
  await expect(page.getByTestId('ghost-line')).toHaveCount(0)
  // Step 2: tap the brake start and slide it 10 m later; the end is pushed along with it.
  await page.getByTestId('ribbon-b0-start').click()
  await page.getByRole('slider', { name: /Earlier/ }).fill('10')
  await page.getByRole('button', { name: 'Close marker' }).click()
  await expect(page.getByTestId('ghost-line')).toBeVisible()
  await expect(page.getByTestId('outcome-gap')).toHaveText(/^\+\d+\.\d\d$/)
  expect(Number(await time.textContent())).toBeGreaterThan(optimal + 0.2)
  // Step 3: reset puts the optimal inputs back.
  await page.getByRole('button', { name: 'Reset inputs' }).click()
  await expect(page.getByTestId('ghost-line')).toHaveCount(0)
  await expect(time).toHaveText(optimal.toFixed(2))
})

test('a light brake runs wide too, set with the pressure slider (INP-1)', async ({ page }) => {
  // Lower both ends of the first brake ribbon to 10%.
  await page.getByRole('radio', { name: 'Inputs' }).click()
  for (const end of ['start', 'end']) {
    await page.getByTestId(`ribbon-b0-${end}`).click()
    await page.getByRole('slider', { name: /Brake pressure/ }).fill('10')
    await expect(page.getByTestId(`ribbon-b0-${end}`)).toHaveText('10')
    await page.getByRole('button', { name: 'Close marker' }).click()
  }
  await expect(page.getByTestId('ghost-line')).toBeVisible()
})
