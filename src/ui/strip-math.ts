/**
 * Finds which card in a horizontal strip sits nearest its centre (PREF-6).
 *
 * @module ui/strip-math
 */

/**
 * Id of the strip child nearest the strip's horizontal centre.
 *
 * @param strip - The scrolling list; each child carries its element id in `data-id`.
 * @returns The id, or null when the strip is empty.
 */
export function nearestToCentre(strip: HTMLElement): string | null {
  // Compare each child's centre with the strip's centre, in screen pixels.
  const box = strip.getBoundingClientRect()
  const centre = box.left + box.width / 2
  let best: { id: string; gap: number } | null = null
  for (const child of Array.from(strip.children)) {
    const id = (child as HTMLElement).dataset.id
    const r = child.getBoundingClientRect()
    const gap = Math.abs(r.left + r.width / 2 - centre)
    if (id && (!best || gap < best.gap)) best = { id, gap }
  }
  return best?.id ?? null
}
