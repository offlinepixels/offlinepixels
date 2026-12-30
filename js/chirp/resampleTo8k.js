// Brings any microphone rate down to 8,000 samples a second, a piece at a time, so the listener has less to do.
export const RATE = 8000;
const REACH = 12, STEPS = 128;

export function resampleTo8k(rate) {
  const step = rate / RATE, wide = Math.max(1, step), side = Math.ceil(REACH * wide), size = side * 2;
  // One short filter per position between two samples
  const filters = Array.from({ length: STEPS + 1 }, (_, p) => {
    const f = new Float32Array(size);
    let sum = 0;
    for (let i = 0; i < size; i++) {
      const x = (i - side + 1 - p / STEPS) / wide;
      if (Math.abs(x) < REACH) f[i] = (x ? Math.sin(Math.PI * x) / (Math.PI * x) : 1) * (0.5 + 0.5 * Math.cos(Math.PI * x / REACH));
      sum += f[i];
    }
    return f.map(v => v / sum);
  });
  let kept = new Float32Array(size), at = side - 1;
  return function convert(chunk) {
    const all = new Float32Array(kept.length + chunk.length);
    all.set(kept);
    for (let i = 0; i < chunk.length; i++) all[kept.length + i] = Number.isFinite(chunk[i]) ? chunk[i] : 0;
    const out = new Float32Array(Math.max(0, Math.ceil((all.length - side - at) / step)));
    let count = 0;
    while (Math.floor(at) + side < all.length && count < out.length) {
      const whole = Math.floor(at), f = filters[Math.round((at - whole) * STEPS)], first = whole - side + 1;
      let sum = 0;
      for (let i = 0; i < size; i++) sum += all[first + i] * f[i];
      out[count++] = sum;
      at += step;
    }
    const drop = Math.max(0, Math.min(all.length, Math.floor(at) - side + 1));
    kept = all.slice(drop); at -= drop;
    return out.subarray(0, count);
  };
}
