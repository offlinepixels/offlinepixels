// Turns microphone sound of any rate into 16 kHz piece by piece, so a night takes a third of the room and work.
// Must stay free of imports and outside names: listenAllNight sends its source text to the audio thread.
export function resample(from, to) {
  const slow = Math.min(from, to), half = Math.ceil(8 * from / slow), taps = 2 * half, phases = 64;
  const cut = 0.92 * slow / from;   // just under half the lower rate, so nothing folds back as a false tone
  const table = [];
  for (let p = 0; p <= phases; p++) {
    const row = new Float32Array(taps);
    let sum = 0;
    for (let i = 0; i < taps; i++) {
      const x = i - half + 1 - p / phases, w = Math.abs(x) < half ? 0.5 + 0.5 * Math.cos(Math.PI * x / half) : 0;
      row[i] = w * (x ? Math.sin(Math.PI * cut * x) / (Math.PI * x) : cut);
      sum += row[i];
    }
    table.push(row.map(v => v / sum));
  }
  const step = from / to;
  let held = new Float32Array(taps + 1024), count = 0, place = 0;
  // give(sample) is called for every finished sample
  return (block, give) => {
    if (count + block.length > held.length) {
      const wider = new Float32Array(count + block.length);
      wider.set(held.subarray(0, count));
      held = wider;
    }
    held.set(block, count);
    count += block.length;
    let at = Math.floor(place);
    while (at + taps <= count) {
      const row = table[Math.round((place - at) * phases)];
      let sum = 0;
      for (let i = 0; i < taps; i++) sum += held[at + i] * row[i];
      give(sum);
      place += step;
      at = Math.floor(place);
    }
    const done = Math.min(at, count);
    held.copyWithin(0, done, count);
    count -= done;
    place -= done;
  };
}
