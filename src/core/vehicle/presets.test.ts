// CAR-4: the presets file is valid, and the checker catches bad ranges and units.
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import rawPresets from '@presets/vehicles.json'
import { VEHICLE_TYPES } from './contract'
import { parseVehiclePresets } from './parse'
import { getVehiclePreset } from './presets'
import { FIELD_RULES } from './rules'

/** Deep copy of the real file, so each test can break it safely. */
const freshFile = (): Record<string, any> => structuredClone(rawPresets) as Record<string, any>

describe('presets/vehicles.json (CAR-4)', () => {
  it('passes every range and unit check', () => {
    const result = parseVehiclePresets(rawPresets)
    expect(result.ok ? [] : result.errors).toEqual([])
  })

  it('has every car type with every field', () => {
    for (const type of VEHICLE_TYPES) {
      const preset = getVehiclePreset(type)
      for (const field of Object.keys(FIELD_RULES)) {
        expect(Number.isFinite(preset[field as keyof typeof FIELD_RULES])).toBe(true)
      }
    }
  })

  it('converts kW to W', () => {
    expect(getVehiclePreset('kart').powerW).toBe(rawPresets.vehicles.kart.power.value * 1000)
  })

  it('keeps the placeholder character: kart is lightest and least powerful, open-wheel has most downforce', () => {
    const kart = getVehiclePreset('kart')
    const coupe = getVehiclePreset('coupe')
    const openWheel = getVehiclePreset('openWheel')
    expect(kart.powerW).toBeLessThan(coupe.powerW)
    expect(kart.massKg).toBeLessThan(openWheel.massKg)
    expect(openWheel.downforceClA).toBeGreaterThan(coupe.downforceClA)
  })
})

describe('parseVehiclePresets', () => {
  it('rejects a file with no vehicles', () => {
    expect(parseVehiclePresets({})).toEqual({ ok: false, errors: ['file: missing "vehicles" object'] })
    expect(parseVehiclePresets(null).ok).toBe(false)
  })

  it('reports a missing car type', () => {
    const file = freshFile()
    delete file.vehicles.coupe
    expect(parseVehiclePresets(file)).toEqual({ ok: false, errors: ['coupe: missing'] })
  })

  it('reports a wrong unit', () => {
    const file = freshFile()
    file.vehicles.kart.power.unit = 'hp'
    const result = parseVehiclePresets(file)
    expect(result.ok).toBe(false)
    expect(!result.ok && result.errors[0]).toContain('kart.power: unit is "hp", expected "kW"')
  })

  it('reports a missing field, a non-number and a bad status', () => {
    const file = freshFile()
    delete file.vehicles.kart.grip
    file.vehicles.kart.mass.value = 'heavy'
    file.vehicles.kart.status = 'guess'
    file.vehicles.kart.label = ''
    const result = parseVehiclePresets(file)
    expect(!result.ok && result.errors).toEqual(
      expect.arrayContaining([
        expect.stringContaining('kart.grip: missing'),
        'kart.mass: value must be a number',
        'kart.status: must be "placeholder" or "researched"',
        'kart.label: must be a non-empty string',
      ]),
    )
  })

  it('reports a wheelbase longer than the car', () => {
    const file = freshFile()
    file.vehicles.kart.wheelbase.value = 1.9
    const result = parseVehiclePresets(file)
    expect(!result.ok && result.errors).toContain("kart.wheelbase: must be shorter than the car's length")
  })

  it('rejects any value outside its allowed range, for every field', () => {
    const fields = Object.values(FIELD_RULES)
    fc.assert(
      fc.property(
        fc.constantFrom(...VEHICLE_TYPES),
        fc.constantFrom(...fields),
        fc.boolean(),
        fc.double({ min: 1e-6, max: 1e4, noNaN: true }),
        (type, rule, below, amount) => {
          const file = freshFile()
          file.vehicles[type][rule.fileKey].value = below ? rule.min - amount : rule.max + amount
          const result = parseVehiclePresets(file)
          expect(result.ok).toBe(false)
          expect(!result.ok && result.errors.join('\n')).toContain(`${type}.${rule.fileKey}:`)
        },
      ),
    )
  })
})
