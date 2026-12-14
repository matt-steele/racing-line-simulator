// The versioned save format reads every released version and rejects anything else (TRK-9).
import { describe, expect, it } from 'vitest'
import { decodeCar, decodeScenario, encodeCar, encodeScenario, SAVE_FORMAT, SAVE_FORMAT_VERSION } from '@storage'
import { DEFAULT_INPUTS_VERSION } from '@core/solver'
import { SAMPLE } from './storage.suite'
import v1 from './__fixtures__/scenario-v1.json'

describe('save format (TRK-9)', () => {
  it('writes the format name and current version', () => {
    const file = encodeScenario(SAMPLE)
    expect(file.format).toBe(SAVE_FORMAT)
    expect(file.version).toBe(SAVE_FORMAT_VERSION)
    expect(decodeScenario(JSON.parse(JSON.stringify(file)))).toEqual(SAMPLE)
  })

  it('leaves out empty line edits and added points', () => {
    const file = encodeScenario({ track: SAMPLE.track, lineEdits: {}, addedPoints: [] })
    expect(file).not.toHaveProperty('lineEdits')
    expect(file).not.toHaveProperty('addedPoints')
    expect(file).not.toHaveProperty('inputEdits')
  })

  it('drops damaged added points', () => {
    const file = { ...encodeScenario(SAMPLE), addedPoints: [{ id: 'u1', trackS: 'x', offsetM: 0 }, { id: 'u2', trackS: 3, offsetM: 0 }] }
    expect(decodeScenario(file)?.addedPoints).toEqual([{ id: 'u2', trackS: 3, offsetM: 0 }])
  })

  it('drops damaged ribbon changes, and ignores the pedal markers of an older save', () => {
    const file = { ...encodeScenario(SAMPLE), inputEdits: { b0: { startShiftM: 'x' }, t1: { endPct: 60 } }, planEdits: { b0: { brake: 2 } } }
    const data = decodeScenario(file)
    expect(data?.inputEdits).toEqual({ t1: { endPct: 60 } })
    expect(data).not.toHaveProperty('planEdits')
  })

  it('keeps added and removed ribbons, and drops damaged ones (Matt, Dec 13)', () => {
    const added = { kind: 'throttle', startS: 30, endS: 40, startPct: 100, endPct: 70 }
    const inputEdits = { b0: { removed: true }, x1: { added, endShiftM: 2 }, x2: { added: { ...added, kind: 'clutch' } }, x3: { added: { ...added, endS: 'x' } }, b1: { removed: 'yes' } }
    expect(decodeScenario({ ...encodeScenario(SAMPLE), inputEdits })?.inputEdits).toEqual({ b0: { removed: true }, x1: { added, endShiftM: 2 } })
  })

  it('drops ribbon changes made on older default ribbons, whose ids now name other corners (Matt, Dec 14)', () => {
    const { inputDefaults: _madeOn, ...older } = encodeScenario(SAMPLE)
    expect(encodeScenario(SAMPLE).inputDefaults).toBe(DEFAULT_INPUTS_VERSION)
    expect(decodeScenario(older)?.inputEdits).toBeUndefined()
    expect(decodeScenario({ ...older, inputDefaults: DEFAULT_INPUTS_VERSION - 1 })?.track).toEqual(SAMPLE.track)
    expect(decodeScenario({ ...older, inputDefaults: DEFAULT_INPUTS_VERSION - 1 })?.inputEdits).toBeUndefined()
  })

  it('still opens a save written by version 1', () => {
    // This file is frozen: never edit it. Add a new fixture for each new version.
    const data = decodeScenario(v1)
    expect(data?.track.elements.map((e) => e.kind)).toEqual(['straight', 'corner', 'chicane'])
    expect(data?.lineEdits?.['c0-apex-0']).toEqual({ alongM: 30, offsetM: -1 })
  })

  it('rejects other JSON, newer versions and damaged tracks', () => {
    const good = encodeScenario(SAMPLE)
    expect(decodeScenario(null)).toBeNull()
    expect(decodeScenario({ ...good, format: 'other' })).toBeNull()
    expect(decodeScenario({ ...good, version: SAVE_FORMAT_VERSION + 1 })).toBeNull()
    expect(decodeScenario({ ...good, version: 0 })).toBeNull()
    expect(decodeScenario({ ...good, version: 1.5 })).toBeNull()
    expect(decodeScenario({ ...good, track: { elements: [good.track.elements[0]] } })).toBeNull()
    expect(decodeScenario({ ...good, track: { elements: [{ id: 'a', kind: 'loop', widthM: 8 }, { id: 'b', kind: 'straight', widthM: 8 }] } })).toBeNull()
    expect(decodeScenario({ ...good, track: { elements: [{ id: 'a', kind: 'straight', widthM: Number.NaN }, { id: 'b', kind: 'straight', widthM: 8 }] } })).toBeNull()
  })
})

describe('added point kinds (LINE-3)', () => {
  it('keeps a known kind and drops a point of an unknown kind', () => {
    const file = { ...encodeScenario(SAMPLE), addedPoints: [{ id: 'u1', trackS: 1, offsetM: 0, kind: 'apex' }, { id: 'u2', trackS: 2, offsetM: 0, kind: 'bogus' }] }
    expect(decodeScenario(file)?.addedPoints).toEqual([{ id: 'u1', trackS: 1, offsetM: 0, kind: 'apex' }])
  })
})

describe('car save format (PREF-2, TRK-9)', () => {
  it('round-trips a car and refuses anything else', () => {
    const car = { type: 'openWheel', tune: { mass: 90 }, driveline: { drive: 'fwd' } } as const
    expect(decodeCar(JSON.parse(JSON.stringify(encodeCar(car))))).toEqual(car)
    expect(decodeCar(encodeScenario({ track: { elements: [] } }))).toBeNull()
    expect(decodeCar({ format: 'rls-car', version: 2, car })).toBeNull()
    expect(decodeCar({ format: 'rls-car', version: 1, car: { type: 'tank', tune: {} } })).toBeNull()
    expect(decodeCar(null)).toBeNull()
  })
})

describe('closed circuits (TRK-12)', () => {
  it('keeps a closed track closed through a save', () => {
    const closed = { ...SAMPLE, track: { ...SAMPLE.track, closed: true } }
    expect(decodeScenario(JSON.parse(JSON.stringify(encodeScenario(closed))))?.track.closed).toBe(true)
  })
})

describe('background image (TRK-13)', () => {
  const background = { assetId: 'img-1', centreX: 1, centreY: 2, rotationRad: 0.5, widthM: 80, aspect: 0.5, opacity: 0.7, locked: false, hidden: true }

  it('writes only when there is one, and reads it back', () => {
    expect(encodeScenario(SAMPLE)).not.toHaveProperty('background')
    expect(decodeScenario(encodeScenario({ ...SAMPLE, background }))?.background).toEqual(background)
  })

  it('drops a damaged background but keeps the save, and holds opacity to 0 to 1', () => {
    const file = encodeScenario(SAMPLE)
    expect(decodeScenario({ ...file, background: { ...background, widthM: -3 } })).not.toHaveProperty('background')
    expect(decodeScenario({ ...file, background: { ...background, assetId: 7 } })).not.toHaveProperty('background')
    expect(decodeScenario({ ...file, background: { ...background, opacity: 4, locked: 'yes' } })?.background).toMatchObject({ opacity: 1, locked: false })
  })
})
