// Before and after: only a change bigger than the difference between the claps themselves counts as a change.
// floor: the smallest share that counts, because the same room never reads exactly the same twice.
export function compareBand(before, after, floor = 0.1) {
  if (!before?.time || !after?.time) return null;
  const diff = after.time - before.time, doubt = Math.max(before.spread, after.spread, before.time * floor);
  return { percent: Math.round(100 * Math.abs(diff) / before.time), way: Math.abs(diff) <= doubt ? 'same' : diff < 0 ? 'down' : 'up' };
}
