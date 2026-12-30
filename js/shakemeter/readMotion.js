// One motion event as plain numbers, or null when it is empty (computers send empty ones). t: seconds. a: shaking alone. g: shaking plus gravity.
const three = v => v && [v.x, v.y, v.z].every(n => typeof n === 'number' && Number.isFinite(n)) ? [v.x, v.y, v.z] : null;

export function readMotion(event, now) {
  const a = three(event.acceleration), g = three(event.accelerationIncludingGravity);
  if (!a && !g) return null;
  // The event's own time is the real one; a few old browsers count it from 1970, then the page's clock is used
  const t = Math.abs(event.timeStamp - now) < 2000 ? event.timeStamp : now;
  return { t: t / 1000, a, g };
}
