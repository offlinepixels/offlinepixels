// Listens to the live sound for one loud, sudden moment at a time and hands over its recording once the room is quiet again.
// noise and quietSamples come from the two second listen before the claps.
// feed(part) returns null, 'heard' at the moment a clap starts, or { samples, near } when it has died away.

const BEFORE = 0.3, SHORTEST = 0.7, LONGEST = 7, SLOW = 0.02;

export function clapFinder(rate, noise, quietSamples) {
  const keep = Math.round(rate * BEFORE), size = Math.round(rate * 0.005);
  // How loud the quiet room is without its deepest rumble, heard the same way as the fading clap below
  let quiet = 0, drift = 0;
  for (const v of quietSamples) { drift += SLOW * (v - drift); quiet += (v - drift) ** 2 / quietSamples.length; }
  const alarm = Math.max(noise.middle * 200, noise.high * 200, 1e-5);   // 23 decibels over the room, and never a whisper
  let past = new Float32Array(0), parts = [], near = 0, held = 0, ringing = false, calm = 0, deaf = 0;
  let last = 0, sum = 0, count = 0, slow = 0, body = 0;
  const reset = () => { parts = []; held = 0; ringing = false; calm = 0; deaf = Math.round(rate * 0.15); past = new Float32Array(0); };

  return {
    reset,
    feed(part) {
      let result = null;
      const at = held;
      for (let i = 0; i < part.length; i++) {
        // Simple brightness filter: takes out rumble so a passing truck does not count as a clap
        const v = part[i], bright = 2 * (v - last);
        slow += SLOW * (v - slow);
        body = v - slow;
        last = v;
        sum += ringing ? body * body : bright * bright;
        if (++count < size) continue;
        const power = sum / count;
        sum = 0; count = 0;
        if (deaf > 0) { deaf -= size; continue; }
        if (!ringing && power > alarm) { ringing = true; near = past.length + i; result = 'heard'; }
        else if (ringing) calm = power < quiet * 2.5 ? calm + 1 : Math.max(0, calm - 2);
      }
      if (result) parts.push(past);
      if (ringing) { parts.push(part); held += part.length; }
      else {
        const joined = new Float32Array(Math.min(keep, past.length + part.length)), all = past.length + part.length;
        const drop = all - joined.length;
        if (drop < past.length) joined.set(past.subarray(drop));
        joined.set(part.subarray(Math.max(0, drop - past.length)), Math.max(0, past.length - drop));
        past = joined;
      }
      const seconds = held / rate;
      if (ringing && at && (seconds > LONGEST || (seconds > SHORTEST && calm > 50))) {
        const samples = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
        let to = 0;
        for (const p of parts) { samples.set(p, to); to += p.length; }
        result = { samples, near };
        reset();
      }
      return result;
    }
  };
}
