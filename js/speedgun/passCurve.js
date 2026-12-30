// The physics of a car going by in a straight line at a steady speed: how much its pitch is shifted at each moment.
// v: speed (m/s), d: distance to the side at the closest point (m), c: speed of sound (m/s),
// t: seconds after the closest point was heard. The sound's own travel time is included.
// The answer is a logarithm: 0 is the car's own pitch, 0.05 is about 5 percent higher.
export function pitchShift(t, v, d, c) {
  const heard = t + d / c, c2 = c * c, k = c2 - v * v;
  const root = Math.sqrt(c2 * v * v * heard * heard + k * d * d);
  return Math.log((c2 - c2 * v * v * heard / root) / k);
}
// How far the car has turned from "straight at you" (1) through "right beside you" (0) to "straight away" (-1)
export function facing(t, v, d, c) {
  const heard = t + d / c, c2 = c * c, k = c2 - v * v;
  const left = (c2 * heard - Math.sqrt(c2 * v * v * heard * heard + k * d * d)) / k;   // when that sound left the car
  return -v * left / Math.hypot(v * left, d);
}
