// M6 end-to-end: pick a car and tune it from the Vehicle editor; the lap time follows, and the car
// is still chosen after a reload (CAR-1, CAR-2, PREF-2).
import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  // Start with track editor mode off, so the map is full screen.
  await page.addInitScript(() => localStorage.setItem('rls-ui', JSON.stringify({ state: { editorOn: false, outcomesOpen: true }, version: 1 })))
  await page.goto('/')
  await page.waitForTimeout(300)
})

test('switches to the open-wheel car, tunes its mass, and keeps it after a reload (CAR-1, CAR-2)', async ({ page }) => {
  // Step 1: open the Vehicle editor from the menu; the kart is chosen.
  const time = page.getByTestId('outcome-time')
  const kart = Number(await time.textContent())
  await page.getByRole('button', { name: 'Menu' }).click()
  await page.getByRole('menuitem', { name: /Vehicle editor/ }).click()
  const panel = page.getByRole('dialog', { name: 'Vehicle editor' })
  await expect(panel.getByRole('radio', { name: 'Kart' })).toHaveAttribute('aria-checked', 'true')
  // Step 2: the open-wheel car is faster; more mass slows it again.
  await panel.getByRole('radio', { name: 'Open-wheel' }).click()
  await expect.poll(async () => Number(await time.textContent())).toBeLessThan(kart)
  const light = Number(await time.textContent())
  await panel.getByRole('slider', { name: /Mass/ }).fill('150')
  await expect.poll(async () => Number(await time.textContent())).toBeGreaterThan(light)
  // Step 3: the car is part of the saved scenario.
  await page.waitForTimeout(600)
  await page.reload()
  await page.getByRole('button', { name: 'Menu' }).click()
  await page.getByRole('menuitem', { name: /Vehicle editor/ }).click()
  await expect(page.getByRole('radio', { name: 'Open-wheel' })).toHaveAttribute('aria-checked', 'true')
  // Step 4: the info HUD lists the car, read-only.
  await expect(page.getByTestId('car-summary')).toContainText('Open-wheel')
})

test('saves a car by name and opens it again after a reload (PREF-2)', async ({ page }) => {
  // Step 1: pick the coupe and save it.
  await page.getByRole('button', { name: 'Menu' }).click()
  await page.getByRole('menuitem', { name: /Vehicle editor/ }).click()
  const panel = page.getByRole('dialog', { name: 'Vehicle editor' })
  await panel.getByRole('radio', { name: 'Coupe' }).click()
  const saves = panel.getByRole('region', { name: 'Car saves' })
  await saves.getByRole('textbox', { name: 'Save name' }).fill('Club coupe')
  await saves.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(saves.getByRole('button', { name: 'Open Club coupe' })).toBeVisible()
  // Step 2: switch back to the kart, reload, and open the saved car.
  await panel.getByRole('radio', { name: 'Kart' }).click()
  await page.waitForTimeout(600)
  await page.reload()
  await page.getByRole('button', { name: 'Menu' }).click()
  await page.getByRole('menuitem', { name: /Vehicle editor/ }).click()
  await page.getByRole('button', { name: 'Open Club coupe' }).click()
  await expect(page.getByRole('radio', { name: 'Coupe' })).toHaveAttribute('aria-checked', 'true')
  const del = (await page.getByRole('button', { name: 'Delete Club coupe' }).boundingBox())!
  expect(del.height).toBeGreaterThanOrEqual(44)
})
