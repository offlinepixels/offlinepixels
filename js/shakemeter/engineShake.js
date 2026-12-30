// What an engine's RPM means for the sensor. A four stroke engine fires once per cylinder every two turns, and that beat is its main shake.
export const firingSpeed = (rpm, cylinders) => rpm / 60 * cylinders / 2;
// The highest RPM whose main shake these readings can still follow, rounded down to tens
export const highestRpm = (fastest, cylinders) => Math.floor(fastest * 120 / cylinders / 10) * 10;

// Which multiple of the engine speed (0.5, 1, 1.5 ...) a shake lines up with, or null
export function engineMultiple(wiggles, rpm) {
  const turns = rpm / 60, multiple = Math.round(2 * wiggles / turns) / 2;
  return multiple && Math.abs(wiggles - multiple * turns) <= 0.3 + 0.04 * wiggles ? multiple : null;
}
