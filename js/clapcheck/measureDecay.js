// How long one part of the sound rings after a clap: the time to fall by 60 decibels, in seconds, worked out from the early part of the fall.
// The energy still to come is added up from the end backwards (Schroeder), with the room noise taken out and the part hidden under it put back.
export function measureDecay(x, rate, start, noise, frame, least) {
  const size = Math.round(frame * rate), step = size >> 1;
  const mean = i => { let sum = 0; for (let j = i; j < i + size; j++) sum += x[j] * x[j]; return sum / size; };
  // Where the fall sinks into the room noise: two looks in a row under the line, so one short dip does not count
  const line = noise * 2.5;
  let end = -1;
  for (let i = start, under = 0; i + size <= x.length; i += step) {
    under = mean(i) < line ? under + 1 : 0;
    if (under === 2) { end = i - step; break; }
  }
  if (end < 0) end = x.length - size;
  if (end - start < size) return { why: 'hidden' };

  const left = new Float64Array(end - start + 1);
  for (let i = end - 1; i >= start; i--) left[i - start] = left[i - start + 1] + x[i] * x[i] - noise;
  const last = Math.max(noise * 0.5, mean(Math.max(start, end - size)) - noise);

  let time = 0.3, fit = null;
  for (let round = 0; round < 12; round++) {
    // The last look was half a frame before the end, so it has fallen a little more by then
    const hidden = last * 10 ** (-3 * frame / time) * time * rate / 13.8155, full = left[0] + hidden;
    if (!(full > 0)) return { why: 'hidden' };
    const depth = 10 * Math.log10(full / hidden), to = Math.min(23, depth - 2);
    if (to < least) { fit = null; if (round) return { why: 'hidden', depth }; time /= 2; continue; }
    let n = 0, st = 0, sl = 0, stt = 0, stl = 0, sll = 0;
    const hop = Math.max(1, Math.round(rate / 2000));
    for (let i = 0; i < left.length; i += hop) {
      const level = 10 * Math.log10(Math.max(1e-30, left[i] + hidden) / full);
      if (level > -3) continue;
      if (level < -to) break;
      const t = i / rate;
      n++; st += t; sl += level; stt += t * t; stl += t * level; sll += level * level;
    }
    if (n < 6) return { why: 'hidden', depth };
    const top = n * stl - st * sl, slope = top / (n * stt - st * st);
    if (!(slope < 0)) return { why: 'uneven' };
    const next = -60 / slope;
    fit = { time: next, straight: top * top / ((n * stt - st * st) * (n * sll - sl * sl)), depth };
    if (Math.abs(next - time) < time * 0.002) break;
    time = next;
  }
  if (!fit) return { why: 'hidden' };
  // A real room falls close to a straight line. A single late echo or another noise makes a staircase.
  return fit.straight < 0.9 ? { why: 'uneven', ...fit, time: undefined } : fit;
}
