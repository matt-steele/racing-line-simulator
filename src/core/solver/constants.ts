/**
 * Physical constants and solver settings (SIM-1, SIM-2).
 *
 * @module core/solver/constants
 */
import type { Meters, MetersPerSecond } from '@core/units'

/** Standard gravity, in metres per second squared. */
export const GRAVITY = 9.81

/** Air density at sea level and 15 °C, in kilograms per cubic metre. */
export const AIR_DENSITY = 1.225

/** Largest gap between solver samples, in metres (SIM-2 asks for at least every 0.1 m). */
export const MAX_SAMPLE_STEP_M: Meters = 0.1

/**
 * Lowest speed used when dividing power by speed, in metres per second.
 * Power over speed grows without limit near standstill; grip caps it long before this matters.
 */
export const MIN_POWER_SPEED: MetersPerSecond = 1
