// Runs a detector over a long recording two minutes at a time, so a phone does not run out of memory.
// Cuts fall in the quietest moment near each two minute mark. find(recording) returns a list of things with a time.
const PIECE = 120, LOOK = 3;

export function inPieces(recording, find) {
  const { samples, rate } = recording, found = [], size = Math.round(rate * 0.03);
  if (samples.length <= PIECE * 1.25 * rate) return find(recording);
  for (let from = 0; from < samples.length;) {
    let to = samples.length;
    if (to - from > PIECE * 1.25 * rate) {
      let least = Infinity;
      for (let at = from + (PIECE - LOOK) * rate; at < from + PIECE * rate; at += size) {
        let sum = 0;
        for (let i = at; i < at + size; i++) sum += samples[i] ** 2;
        if (sum < least) { least = sum; to = at + (size >> 1); }
      }
    }
    for (const one of find({ samples: samples.subarray(from, to), rate })) found.push({ ...one, time: one.time + from / rate });
    from = to;
  }
  return found;
}
