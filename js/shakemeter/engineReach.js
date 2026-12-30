// What this phone can do with an engine's main shake, by RPM, cylinders and readings a second:
// 'fine' it can count it, 'rough' only its strength comes through, 'lost' even the strength can vanish, 'high' too fast to try.
import { fastestCount } from './sensorRate.js';
import { firingSpeed } from './engineShake.js';

export const ROUGH_RPM = 900;           // idle only: above it an engine with many cylinders is far too fast
const NEAR_RATE = 3, NEAR_HALF = 1.5;   // wiggles a second. The shake itself vanishes within 2 and 1; the rest allows for a dash needle a little off
const OVERLAP = 1.5, OWN_OVERTONE = 2;

// A shake too fast to count shows up in the readings as this slower one, with about the same strength
const folded = (speed, rate) => Math.abs(speed - rate * Math.round(speed / rate));

export function engineReach(rpm, cylinders, rate) {
  const speed = firingSpeed(rpm, cylinders);
  if (speed <= fastestCount(rate)) return 'fine';
  if (cylinders < 5 || rpm > ROUGH_RPM) return 'high';
  const slow = folded(speed, rate);
  return slow < NEAR_RATE || rate / 2 - slow < NEAR_HALF ? 'lost' : 'rough';
}
// The false slower shake lands on the engine's own rocking (once per turn, or every second turn), or on its own overtone. The two add up or cancel by chance.
export function overlaps(rpm, cylinders, rate) {
  const speed = firingSpeed(rpm, cylinders), slow = folded(speed, rate), turns = rpm / 60;
  return Math.abs(slow - folded(2 * speed, rate)) < OWN_OVERTONE || [0.5, 1].some(k => Math.abs(slow - k * turns) < OVERLAP);
}
// The nearest idle that does work, to suggest when the shake is lost
export function nearestIdle(rpm, cylinders, rate) {
  for (let step = 10; step <= 200; step += 10) {
    for (const other of [rpm - step, rpm + step]) {
      if (other >= 500 && other <= ROUGH_RPM && ['fine', 'rough'].includes(engineReach(other, cylinders, rate)) && !overlaps(other, cylinders, rate)) return Math.round(other / 10) * 10;
    }
  }
  return null;
}
