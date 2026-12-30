// Picks single knocks out of the live sound. quietSamples is the short listen before the first knock.
// feed(part) returns a list, usually empty, of recordings that each start 20 ms before a knock and end 180 ms after it.
const BEFORE = 0.02, AFTER = 0.18, REST = 0.1;

export function knockFinder(rate, quietSamples) {
  const size = Math.round(rate * 0.004), before = Math.round(rate * BEFORE), whole = before + Math.round(rate * AFTER);
  // Without the deepest rumble, so traffic or a hand on the phone does not count as a knock
  let drift = 0;
  const SLOW = 1 - Math.exp(-2 * Math.PI * 120 / rate);
  const power = (x, from) => { let sum = 0; for (let i = from; i < from + size; i++) { drift += SLOW * (x[i] - drift); sum += (x[i] - drift) ** 2; } return sum / size; };
  let quiet = 0, n = 0;
  for (let i = 0; i + size <= quietSamples.length; i += size) { quiet += power(quietSamples, i); n++; }
  quiet /= n || 1;
  const alarm = Math.max(quiet * 30, 1e-6);
  let held = new Float32Array(0), at = 0, slow = quiet, start = -1, rest = 0;

  return {
    // After a pause or a rejected sound: forget what was going on
    reset() { held = new Float32Array(0); at = 0; start = -1; rest = Math.round(rate * REST); slow = quiet; },
    feed(part) {
      const joined = new Float32Array(held.length + part.length), found = [];
      joined.set(held); joined.set(part, held.length); held = joined;
      for (; at + size <= held.length; at += size) {
        const p = power(held, at);
        if (rest > 0) rest -= size;
        else if (start < 0 && p > alarm && p > slow * 12) start = Math.max(0, at - before);   // sudden, not only loud
        slow += 0.15 * (p - slow);
        if (start >= 0 && at + size >= start + whole) { found.push(held.slice(start, start + whole)); start = -1; rest = Math.round(rate * REST); }
      }
      const drop = Math.max(0, (start >= 0 ? start : at - before));
      held = held.slice(drop); at -= drop; if (start >= 0) start -= drop;
      return found;
    }
  };
}
