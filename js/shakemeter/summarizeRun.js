// Turns one timed measurement into its number. It is cut into one second parts and the middle one counts, so a single bump does not decide.
import { pickSignal } from './pickSignal.js';
import { noiseNumber, LOWEST, shakeNumber } from './shakeNumber.js';
import { sensorRate, fastestCount } from './sensorRate.js';
import { shakeSpectrum } from './shakeSpectrum.js';
import { wigglesPerSecond } from './wigglesPerSecond.js';

const PART = 1, LONG_PART = 2, STEP = 0.125;
const middle = list => { const s = [...list].sort((a, b) => a - b), n = s.length; return n ? (s[(n - 1) >> 1] + s[n >> 1]) / 2 : 0; };

export function summarizeRun(samples, seconds) {
  const signal = pickSignal(samples), rate = sensorRate(signal.t), fastest = fastestCount(rate);
  const cut = length => {
    const parts = [];
    for (let k = 0; k < Math.floor(seconds / length + 1e-6); k++) {
      const from = signal.t[0] + k * length, keep = signal.t.map((t, i) => t >= from && t < from + length ? i : -1).filter(i => i >= 0);
      if (keep.length >= 0.6 * rate * length) parts.push({ t: keep.map(i => signal.t[i]), axes: signal.axes.map(v => keep.map(i => v[i])) });
    }
    return parts;
  };
  const noise = noiseNumber(signal.axes);
  const parts = cut(PART).map(part => shakeNumber(part, noise)), number = middle(parts);
  // Every part has the same say in the speed too, whatever its strength
  const spectra = cut(LONG_PART).map(part => shakeSpectrum(part, fastest, STEP));
  const mean = spectra.length ? { speeds: spectra[0].speeds, shares: spectra[0].shares.map((_, i) => spectra.reduce((s, x) => s + x.shares[i], 0) / spectra.length) } : { speeds: [], shares: [] };
  const sorted = [...parts].sort((a, b) => a - b), at = q => sorted[Math.round(q * (sorted.length - 1))];
  const base = Math.max(number, LOWEST);
  return {
    number, rate, fastest, source: signal.source, parts,
    enough: parts.length >= 0.7 * seconds / PART,
    wiggles: number < LOWEST ? null : wigglesPerSecond(mean),
    steady: at(0.8) - at(0.2) <= 0.35 * base,
    bump: at(1) > 2 * base && at(1) - number > 2 * LOWEST,
    moved: tilt(samples) > 10
  };
}

// Degrees between the way the phone lay in the first and in the last second
function tilt(samples) {
  const full = samples.filter(s => s.g);
  if (!full.length) return 0;
  const lay = list => [0, 1, 2].map(i => list.reduce((sum, s) => sum + s.g[i], 0) / list.length);
  const a = lay(full.filter(s => s.t < full[0].t + 1)), b = lay(full.filter(s => s.t > full.at(-1).t - 1));
  const size = Math.hypot(...a) * Math.hypot(...b);
  return size ? Math.acos(Math.min(1, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / size)) * 180 / Math.PI : 0;
}
