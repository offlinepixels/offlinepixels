// Follows the pitch of a voice through a recording.
// Pitch every 10 ms (YIN method): the shortest delay at which the wave repeats itself
export function trackPitch({ samples, rate }) {
  const down = Math.max(1, Math.round(rate / 12000)), sr = rate / down, x = new Float32Array(Math.floor(samples.length / down));
  for (let i = 0; i < x.length; i++) { let sum = 0; for (let k = 0; k < down; k++) sum += samples[i * down + k]; x[i] = sum / down; }
  const size = Math.round(sr * 0.035), minLag = Math.floor(sr / 1000), maxLag = Math.ceil(sr / 70), hop = Math.round(sr / 100);
  const frames = [], diff = new Float64Array(maxLag + 2);
  for (let start = 0; start + size + maxLag + 1 < x.length; start += hop) {
    let energy = 0, running = 0, lag = 0;
    for (let i = 0; i < size; i++) energy += x[start + i] ** 2;
    for (let t = 1; t <= maxLag + 1; t++) {
      let sum = 0;
      for (let i = 0; i < size; i++) { const d = x[start + i] - x[start + i + t]; sum += d * d; }
      running += sum;
      diff[t] = running ? sum * t / running : 1;
    }
    for (let t = minLag; t <= maxLag && !lag; t++) {
      if (diff[t] < 0.2) { while (t < maxLag && diff[t + 1] < diff[t]) t++; lag = t; }
    }
    let pitch = null;
    if (lag) {
      const a = diff[lag - 1], b = diff[lag], c = diff[lag + 1], bend = a + c - 2 * b;
      pitch = 69 + 12 * Math.log2(sr / (lag + (bend ? (a - c) / (2 * bend) : 0)) / 440);
    }
    frames.push({ pitch, level: Math.sqrt(energy / size) });
  }
  return { frames, step: hop / sr, lead: size / 2 / sr };
}
