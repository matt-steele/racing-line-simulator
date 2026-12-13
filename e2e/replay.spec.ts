// Replay end-to-end: the vehicle icon rides the line, the player bar plays, steps and scrubs it,
// and the icon follows the car type (SCORE-1; Matt, Dec 13).
import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  // Start with track editor mode off, where the replay shows.
  await page.addInitScript(() => localStorage.setItem('rls-ui', JSON.stringify({ state: { editorOn: false, outcomesOpen: true }, version: 1 })))
  await page.goto('/')
  await page.waitForTimeout(300)
})

/** Reads a readout as a number. */
const value = async (page: import('@playwright/test').Page, id: string) => Number.parseFloat((await page.getByTestId(id).textContent()) ?? '')

test('scrubs, steps and plays the lap, and the icon moves with it (SCORE-1)', async ({ page }) => {
  // Step 1: a kart icon at the start, with the readouts below the map.
  const icon = page.getByTestId('vehicle-icon')
  await expect(icon).toHaveAttribute('data-type', 'kart')
  await expect(page.getByRole('region', { name: 'Replay' })).toBeVisible()
  const start = await icon.boundingBox()
  // Step 2: scrubbing moves the time and the icon.
  await page.getByRole('slider', { name: 'Replay position' }).fill('3')
  expect(await value(page, 'replay-time')).toBe(3)
  await expect(page.getByTestId('replay-lateral')).toContainText('g')
  expect(await icon.boundingBox()).not.toEqual(start)
  // Step 3: one step forward is a tenth of a second.
  await page.getByRole('button', { name: 'Step forward' }).click()
  expect(await value(page, 'replay-time')).toBeCloseTo(3.1)
  // Step 4: play runs the clock until paused.
  await page.getByRole('button', { name: 'Play' }).click()
  await expect.poll(() => value(page, 'replay-time')).toBeGreaterThan(3.4)
  await page.getByRole('button', { name: 'Pause' }).click()
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible()
})

test('shows the car type the user picked (SCORE-1)', async ({ page }) => {
  // The coupe draws a coupe.
  await page.getByRole('button', { name: 'Menu' }).click()
  await page.getByRole('menuitem', { name: /Vehicle editor/ }).click()
  await page.getByRole('dialog', { name: 'Vehicle editor' }).getByRole('radio', { name: 'Coupe' }).click()
  await expect(page.getByTestId('vehicle-icon')).toHaveAttribute('data-type', 'coupe')
})

test('hides in track editor mode', async ({ page }) => {
  // The editor pane takes the replay's place.
  await page.getByRole('button', { name: 'Menu' }).click()
  await page.getByRole('menuitemcheckbox', { name: 'Track editor' }).click()
  await expect(page.getByRole('region', { name: 'Replay' })).toHaveCount(0)
  await expect(page.getByTestId('vehicle-icon')).toHaveCount(0)
})
