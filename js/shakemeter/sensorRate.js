// How many readings a second really arrive, and the fastest shaking they can count. Shaking faster than half the readings shows up as a false, slower one.
export function sensorRate(t) {
  let span = 0, steps = 0;
  for (let i = 1; i < t.length; i++) {
    const d = t[i] - t[i - 1];
    if (d >= 0 && d < 0.25) { span += d; steps++; }   // a long gap is a pause, not a slow sensor
  }
  return span ? steps / span : 0;
}
// A little under half, because right at half the count cannot be trusted either
export const fastestCount = rate => 0.45 * rate;
