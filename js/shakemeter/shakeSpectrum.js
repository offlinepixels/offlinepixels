// How much of a stretch of shaking happens at each speed, from the real reading times (they come unevenly). Shares: 1 means all of it.
import { flatten } from './flatten.js';

const SLOWEST = 0.7;   // wiggles a second

export function shakeSpectrum({ t, axes }, fastest, step) {
  const from = t[0], length = t.at(-1) - from;
  const soft = t.map(x => 0.5 - 0.5 * Math.cos(2 * Math.PI * (x - from) / length));   // fades the ends, so speeds do not smear
  const weight = soft.reduce((a, b) => a + b, 0);
  const flat = axes.map(v => flatten(t, v));
  const power = flat.reduce((sum, v) => sum + v.reduce((a, x, i) => a + soft[i] * x * x, 0) / weight, 0);
  const speeds = [], shares = [];
  for (let f = SLOWEST; f <= fastest; f += step) {
    const re = [0, 0, 0], im = [0, 0, 0];
    for (let i = 0; i < t.length; i++) {
      const angle = 2 * Math.PI * f * (t[i] - from), c = soft[i] * Math.cos(angle), s = soft[i] * Math.sin(angle);
      for (let k = 0; k < 3; k++) { re[k] += c * flat[k][i]; im[k] += s * flat[k][i]; }
    }
    speeds.push(f);
    shares.push(power ? 2 * re.reduce((sum, x, k) => sum + x * x + im[k] * im[k], 0) / weight ** 2 / power : 0);
  }
  return { speeds, shares };
}
