// Camera limits and the 45° rotate buttons (US-45). Pure, no three.
/** Polar angle from straight up: 10° (almost from above) … 100° (10° below the horizon, never from under the floor).
 *  Distances (m): whole body in view ↔ upper half. */
export const CAMERA_LIMITS = { minPolarDeg: 10, maxPolarDeg: 100, minDistance: 1.4, maxDistance: 3.8 } as const;

/** One 45° step left (−1) or right (+1), normalised to (−π, π]. */
export function stepAzimuth(currentRad: number, dir: -1 | 1): number {
  let a = currentRad + (dir * Math.PI) / 4;
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a <= -Math.PI) a += 2 * Math.PI;
  return a;
}
