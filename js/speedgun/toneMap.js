// Turns sound into a map of its tones: one row per moment, one column per pitch step, so that a pitch shift moves a whole
// row sideways by the same amount, harmonics and all. The smooth part of each row is taken out; what stays are the ridges.
import { fft } from '../soundrecorder/fft.js';
import { quantile } from '../soundrecorder/quantile.js';

export const STEP = 0.004;              // width of a column: 0.4 percent in pitch
const LOW = 65, HIGH = 5600, SIZE = 4096, SPLIT = 450;   // below SPLIT hertz a longer look tells close tones apart
export const COLUMNS = Math.floor(Math.log(HIGH / LOW) / STEP);
// Pitch bands, about an octave each: engines live in the low ones, tire hum in the middle, hiss everywhere
export const BANDS = [[66, 130], [130, 260], [260, 520], [520, 1040], [1040, 2080], [2080, 5500]].map(band => band.map(hz => Math.floor(Math.log(hz / LOW) / STEP)));
export const pitchOf = column => LOW * Math.exp(column * STEP);
export const columnOf = hertz => Math.log(hertz / LOW) / STEP;

// samples at 16000 a second. Gives { rows, times, level, sure }: level is loudness (power) without the background,
// sure[band] says for each row how far that band stands out of the background, 0 to 1. Rows are already weighed by it.
export function toneMap(samples, rate, hop = 0.064) {
  const step = Math.round(rate * hop), count = Math.max(0, Math.floor((samples.length - 2 * SIZE) / step) + 1), power = [], times = [];
  const long = spectrum(2 * SIZE), short = spectrum(SIZE), split = Math.round(columnOf(SPLIT));
  for (let r = 0; r < count; r++) {
    const at = r * step, row = new Float64Array(COLUMNS);
    fill(row, 0, split, long(samples, at), rate / SIZE / 2, 0.5);
    fill(row, split, COLUMNS, short(samples, at + SIZE / 2), rate / SIZE, 1);
    power.push(row);
    times.push((at + SIZE) / rate);
  }
  if (!count) return { rows: [], times, level: [], sure: [] };

  // The background: what the quietest moments sound like, column by column. It takes a steady hum away too.
  const total = power.map(row => row.reduce((a, b) => a + b, 0));
  const quiet = quantile(total, 0.12), still = power.filter((_, r) => total[r] <= quiet), back = new Float64Array(COLUMNS);
  for (const row of still) for (let c = 0; c < COLUMNS; c++) back[c] += row[c] / still.length;
  const backTotal = back.reduce((a, b) => a + b, 0) || 1e-12;

  const half = Math.round(0.11 / STEP), rows = [], level = [], sure = BANDS.map(() => []);
  for (let r = 0; r < count; r++) {
    const row = power[r], out = new Float32Array(COLUMNS), log = new Float64Array(COLUMNS), sums = new Float64Array(COLUMNS + 1);
    for (let c = 0; c < COLUMNS; c++) { log[c] = Math.log(row[c] + 1e-14); sums[c + 1] = sums[c] + log[c]; }
    for (let c = 0; c < COLUMNS; c++) {
      const a = Math.max(0, c - half), b = Math.min(COLUMNS, c + half + 1);
      const over = Math.max(0, 1 - 1.5 * back[c] / (row[c] + 1e-14));
      out[c] = Math.max(-0.7, Math.min(2.5, log[c] - (sums[b] - sums[a]) / (b - a))) * over;
    }
    BANDS.forEach(([a, b], k) => {
      let all = 0, behind = 0;
      for (let c = a; c < b; c++) { all += row[c]; behind += back[c]; }
      const weight = Math.max(0, 1 - 1.3 * behind / (all + 1e-14));
      for (let c = a; c < b; c++) out[c] *= weight;
      sure[k].push(weight);
    });
    rows.push(out);
    level.push(Math.max(0, total[r] - backTotal));
  }
  return { rows, times, level, sure };
}

// Power of a piece of sound per frequency, faded in and out at its ends
function spectrum(size) {
  const fade = Float64Array.from({ length: size }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * (i + 0.5) / size));
  const re = new Float64Array(size), im = new Float64Array(size), out = new Float64Array(size / 2);
  return (samples, at) => {
    for (let i = 0; i < size; i++) { re[i] = samples[at + i] * fade[i]; im[i] = 0; }
    fft(re, im);
    for (let i = 0; i < out.length; i++) out[i] = re[i] ** 2 + im[i] ** 2;
    return out;
  };
}
function fill(row, a, b, bins, width, gain) {
  for (let c = a; c < b; c++) {
    const from = pitchOf(c - 0.5) / width, to = pitchOf(c + 0.5) / width;
    if (to - from < 1) { const at = (from + to) / 2, i = Math.floor(at), f = at - i; row[c] = gain * (bins[i] * (1 - f) + bins[i + 1] * f); }
    else { let sum = 0, n = 0; for (let i = Math.ceil(from); i <= to; i++, n++) sum += bins[i]; row[c] = gain * sum / n; }
  }
}
