// Keeps only one part of the sound (steep 8th order edges). Run backwards by default: a filter rings a little by itself,
// and backwards that ringing falls before the clap instead of making the room sound longer than it is.
const QS = [0.5098, 0.6013, 0.9, 2.5629];

function run(x, rate, freq, q, high) {
  const w = 2 * Math.PI * Math.min(freq, rate * 0.45) / rate, c = Math.cos(w), a = Math.sin(w) / (2 * q), n = 1 + a;
  const b1 = (high ? -1 - c : 1 - c) / n, b0 = Math.abs(b1) / 2, a1 = -2 * c / n, a2 = (1 - a) / n;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const y = b0 * (x[i] + x2) + b1 * x1 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = y; x[i] = y;
  }
}

export function bandFilter(samples, rate, from, to, backwards = true) {
  const x = Float64Array.from(samples);
  if (backwards) x.reverse();
  for (const q of QS) { if (from) run(x, rate, from, q, true); if (to) run(x, rate, to, q, false); }
  return backwards ? x.reverse() : x;
}
