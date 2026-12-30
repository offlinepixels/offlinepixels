// The shake number: how strong the shaking is on average, as a percent of the pull of gravity. Twice the shaking gives twice the number.
import { flatten } from './flatten.js';
import { stepSize } from './stepSize.js';

export const GRAVITY = 9.80665;
const SENSOR_NOISE = 0.01;   // m/s2 per axis, for a phone lying still

// The number a phone would show from its own noise and rounding alone
export function noiseNumber(axes) {
  return 100 / GRAVITY * Math.sqrt(3 * (SENSOR_NOISE ** 2 + stepSize(axes) ** 2 / 12));
}
// Anything under this counts as a phone lying still: rougher sensors and rounded readings can make close to 1 on their own
export const LOWEST = 1;

// The usual average for shaking (root mean square) over all three directions, so it does not matter which way the phone lies
export function shakeNumber({ t, axes }, noise = noiseNumber(axes)) {
  if (t.length < 8) return 0;
  const power = axes.reduce((sum, v) => sum + flatten(t, v).reduce((a, x) => a + x * x, 0) / t.length, 0);
  return Math.sqrt(Math.max(0, (100 / GRAVITY) ** 2 * power - noise ** 2));
}
