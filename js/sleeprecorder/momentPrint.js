// Describes a saved moment in 31 plain numbers, so sorting and learning can compare sounds without the sound itself.
import { fft } from '../soundrecorder/fft.js';
import { quantile } from '../soundrecorder/quantile.js';
import { trackPitch } from '../soundrecorder/trackPitch.js';

const BANDS = 20, SHAPE = 10;       // pitch bands measured, and how many are kept in the description
const PITCH_SECONDS = 6;            // the loudest seconds searched for a voice; the whole 30 would be slow on a phone
const mean = list => list.length ? list.reduce((sum, v) => sum + v, 0) / list.length : 0;
const spread = list => { const m = mean(list); return Math.sqrt(mean(list.map(v => (v - m) ** 2))); };
const db = power => 10 * Math.log10(power + 1e-12);

// Returns { raw, sounds, frames, pitches }: raw is the description before scaling, sounds the separate bursts.
export function momentPrint(samples, rate) {
  const full = samples instanceof Int16Array ? 32768 : 1, x = new Float32Array(samples.length);
  for (let i = 0; i < x.length; i++) x[i] = samples[i] / full;
  const size = 2 ** Math.round(Math.log2(rate * 0.032)), hop = size / 2, step = hop / rate;
  const count = Math.max(0, Math.floor((x.length - size) / hop) + 1);
  if (count < 8) return null;

  // Loudness in each pitch band, every 16 ms
  const edges = Array.from({ length: BANDS + 1 }, (_, i) => Math.round(70 * (7600 / 70) ** (i / BANDS) * size / rate));
  for (let b = 1; b <= BANDS; b++) edges[b] = Math.max(edges[b], edges[b - 1] + 1);
  const re = new Float64Array(size), im = new Float64Array(size), bands = Array.from({ length: BANDS }, () => new Float64Array(count));
  const peak = new Float64Array(count), windowed = Float64Array.from({ length: size }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / size));
  for (let f = 0; f < count; f++) {
    for (let i = 0; i < size; i++) { re[i] = x[f * hop + i] * windowed[i]; im[i] = 0; }
    fft(re, im);
    for (let b = 0; b < BANDS; b++) {
      for (let i = edges[b]; i < edges[b + 1] && i < size / 2; i++) {
        const e = re[i] ** 2 + im[i] ** 2;
        bands[b][f] += e;
        if (e > peak[f]) peak[f] = e;
      }
    }
  }
  // The room's own sound is taken off each band
  const power = new Float64Array(count);
  let room = 0;
  for (const band of bands) {
    const floor = quantile(band, 0.1) * 1.6;
    room += floor;
    for (let f = 0; f < count; f++) { band[f] = Math.max(0, band[f] - floor); power[f] += band[f]; }
  }
  const top = quantile(power, 0.98), limit = Math.max(top * 0.02, room * 0.5, 1e-12);

  // Separate bursts of sound: { from, to } in steps, breaks under 80 ms do not split one
  const sounds = [], split = Math.round(0.08 / step);
  for (let f = 0; f < count; f++) {
    if (power[f] < limit) continue;
    const last = sounds.at(-1);
    if (last && f - last.to <= split) last.to = f + 1; else sounds.push({ from: f, to: f + 1 });
  }
  const real = sounds.filter(s => s.to - s.from > 2);
  if (real.length) sounds.splice(0, sounds.length, ...real);
  const on = [];
  for (const { from, to } of sounds) for (let f = from; f < to; f++) if (power[f] >= limit) on.push(f);
  if (on.length < 3) return null;

  // Color of the sound, and how much it changes from moment to moment
  const shapeAt = f => Array.from({ length: SHAPE }, (_, k) => Math.max(-30, db((bands[2 * k][f] + bands[2 * k + 1][f]) / power[f])));
  const shapes = on.map(shapeAt), shape = shapes[0].map((_, k) => mean(shapes.map(s => s[k])));
  const change = mean(shape.map((_, k) => spread(shapes.map(s => s[k]))));
  const quick = [];
  for (let n = 4; n < on.length; n++) if (on[n] - on[n - 4] === 4) quick.push(mean(shape.map((_, k) => Math.abs(shapes[n][k] - shapes[n - 4][k]))));
  const tone = on.map(f => Math.min(1, peak[f] / power[f]));

  // Bursts: how long, how many, how far apart, how fast they start
  const lengths = sounds.map(s => (s.to - s.from) * step), gaps = sounds.slice(1).map((s, i) => (s.from - sounds[i].to) * step);
  const whole = (sounds.at(-1).to - sounds[0].from) * step;
  const rises = sounds.map(s => {
    let high = s.from;
    for (let f = s.from; f < s.to; f++) if (power[f] > power[high]) high = f;
    let f = high;
    while (f > s.from && power[f] > power[high] * 0.1) f--;
    return (high - f) * step;
  });
  // Up and down in loudness: about 4 a second is syllables
  const steady = [];
  for (let n = 1; n < on.length; n++) if (on[n] - on[n - 1] === 1) steady.push(Math.abs(db(power[on[n]]) - db(power[on[n - 1]])));

  // Rasp: a snore flutters 20 to 120 times a second
  const rasp = raspOf(x, rate, on, hop, size);

  // Voice: pitch in the loudest stretches
  const down = Math.max(1, Math.round(rate / 8000)), low = new Float32Array(Math.floor(x.length / down));
  for (let i = 0; i < low.length; i++) { let sum = 0; for (let k = 0; k < down; k++) sum += x[i * down + k]; low[i] = sum / down; }
  const pitches = [], moves = [];
  let left = PITCH_SECONDS, looked = 0;
  for (const s of sounds.map((s, i) => ({ ...s, loud: Math.max(...power.subarray(s.from, s.to)) })).sort((a, b) => b.loud - a.loud)) {
    if (left <= 0) break;
    const from = s.from * hop / down, seconds = Math.min(left, (s.to - s.from) * step, 3);
    const { frames } = trackPitch({ samples: low.subarray(from, Math.min(low.length, from + (seconds + 0.07) * rate / down)), rate: rate / down });
    left -= seconds;
    looked += frames.length;
    let last = null;
    for (const { pitch } of frames) {
      if (pitch !== null) { pitches.push(pitch); if (last !== null && Math.abs(pitch - last) < 3) moves.push(Math.abs(pitch - last)); }
      last = pitch;
    }
  }
  const voiced = looked ? pitches.length / looked : 0, middle = pitches.length ? quantile(pitches, 0.5) : 40;
  const range = pitches.length > 4 ? quantile(pitches, 0.9) - quantile(pitches, 0.1) : 0;

  const raw = [
    ...shape, change, mean(quick), mean(tone), spread(tone), voiced, middle, Math.min(range, 30), mean(moves),
    Math.log2(quantile(lengths, 0.5)), Math.log2(Math.max(...lengths)), Math.log2(sounds.length / Math.max(0.3, whole)), Math.log2(0.05 + (gaps.length ? quantile(gaps, 0.5) : 0)),
    Math.log2(0.01 + quantile(rises, 0.5)), Math.log2(Math.max(0.1, whole)), on.length * step / Math.max(0.1, whole), mean(steady), ...rasp,
    db(quantile(on.map(f => power[f]), 0.9) / quantile(on.map(f => power[f]), 0.3))
  ];
  return { raw, sounds, power, bands, step, voiced, pitches, range, moves: mean(moves) };
}

// How strongly the loudness itself flutters, slow (20 to 45 a second), middle (45 to 80) and fast (80 to 140)
function raspOf(x, rate, on, hop, size) {
  const every = Math.round(rate / 1000), length = 256, sums = [0, 0, 0];
  let blocks = 0, all = 0;
  const re = new Float64Array(length), im = new Float64Array(length);
  for (let n = 0; n < on.length; n += 8) {
    const from = on[n] * hop;
    if (from + length * every > x.length) break;
    let level = 0;
    for (let i = 0; i < length; i++) {
      let sum = 0;
      for (let k = 0; k < every; k++) sum += Math.abs(x[from + i * every + k]);
      re[i] = sum; im[i] = 0; level += sum / length;
    }
    if (!level) continue;
    for (let i = 0; i < length; i++) re[i] = (re[i] / level - 1) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / length));
    fft(re, im);
    const hz = rate / every / length;
    for (let i = Math.ceil(4 / hz); i * hz < 200; i++) {
      const e = re[i] ** 2 + im[i] ** 2, at = i * hz;
      all += e;
      if (at >= 20 && at < 140) sums[at < 45 ? 0 : at < 80 ? 1 : 2] += e;
    }
    blocks++;
  }
  return [...sums.map(s => all ? s / all : 0), blocks ? db(all / blocks / length) : 0];
}
