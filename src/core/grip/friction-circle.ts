/**
 * The v1 grip model: a friction circle that grows with load and downforce (SIM-7).
 *
 * @module core/grip/friction-circle
 */
import type { GripModel, GripState } from './contract'

/** Air density at sea level and 15 °C, kg/m³. Matches the solver's. */
const AIR_DENSITY = 1.225

/**
 * Radius of the friction circle: μ × surface grip × (road load + downforce per kg).
 *
 * @param state - The moment.
 * @returns Total grip, m/s², never negative.
 */
function capacity(state: GripState): number {
  // Downforce grows with speed squared (none at all without wings, even at unbounded speed);
  // a crest can lift the road load below zero, which leaves no grip.
  const { car, speed } = state
  const downforce = car.downforceClA === 0 ? 0 : (0.5 * AIR_DENSITY * car.downforceClA * speed * speed) / car.massKg
  return Math.max(0, car.gripMu * state.gripFactor * (state.loadAccel + downforce))
}

/**
 * Grip left along the direction of travel once cornering has taken its share: (a_x/a)² + (a_y/a)² ≤ 1.
 *
 * @param state - The moment.
 * @returns m/s², never negative.
 */
function remaining(state: GripState): number {
  // Whatever is left of the circle after the sideways demand.
  const total = capacity(state)
  const lateral = Math.abs(state.lateralAccel)
  return Math.sqrt(Math.max(0, total * total - lateral * lateral))
}

/**
 * Braking grip left once cornering has taken its share: the friction ellipse, stretched along the
 * car by the car's braking grip, (a_x / (b a))² + (a_y / a)² ≤ 1.
 *
 * @param state - The moment.
 * @returns m/s², never negative.
 */
const brakeRemaining = (state: GripState): number => (state.car.brakeGrip ?? 1) * remaining(state)

/** Friction circle with downforce, stretched along the car for braking where the car brakes harder than it turns. */
export const frictionCircleGrip: GripModel = {
  id: 'grip/friction-circle',
  description: 'Friction circle whose radius is mu times surface grip times road load plus downforce; driving and braking share what cornering leaves, braking scaled by the car\'s braking grip.',
  lateralLimit: capacity,
  driveLimit: remaining,
  brakeLimit: brakeRemaining,
}
