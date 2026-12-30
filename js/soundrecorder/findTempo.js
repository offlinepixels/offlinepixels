// Works out the tempo of a take from the gaps between its hits.
// Tempo from the gaps between hits. Half and double time fit the same gaps, so it leans
// toward the count-in tempo, or about 105 BPM without one.
export function findTempo(times, countBpm) {
  if (times.length < 4) return null;
  const gaps = [];
  times.forEach((t, i) => times.slice(i + 1, i + 9).forEach(u => { if (u - t < 2.5) gaps.push(u - t); }));
  const center = countBpm || 105, spread = countBpm ? 0.3 : 0.8;
  let best = 0, beat = 0;
  for (let bpm = countBpm ? 40 : 60; bpm <= (countBpm ? 240 : 190); bpm += 0.5) {
    const length = 60 / bpm;
    const near = (gap, target) => Math.exp(-0.5 * ((gap - target) / 0.02) ** 2);
    const fit = gaps.reduce((sum, gap) => sum + near(gap, length) + 0.5 * near(gap, 2 * length) + 0.5 * near(gap, length / 2), 0);
    const score = fit * Math.exp(-0.5 * (Math.log2(bpm / center) / spread) ** 2);
    if (score > best) { best = score; beat = length; }
  }
  if (best < 1) return null;
  // Fine-tune: straight-line fit of hit times against their grid steps
  const steps = gridSteps(times, beat), n = times.length;
  const ms = steps.reduce((a, b) => a + b) / n, mt = times.reduce((a, b) => a + b) / n;
  const slope = steps.reduce((a, k, i) => a + (k - ms) * (times[i] - mt), 0) / steps.reduce((a, k) => a + (k - ms) ** 2, 0);
  return Math.round(15 / slope * 10) / 10;
}

// Sixteenth-note position of every hit, counted from the first one
export function gridSteps(times, beat) {
  let k = 0;
  return times.map((t, i) => (k += i ? Math.round((t - times[i - 1]) / (beat / 4)) : 0));
}
