// Follows a whistle through a recording: one strong, clean tone, higher than a hum. Same answer shape as trackPitch().
import { fft } from './fft.js';

const FROM = 500, TO = 4500;

export function trackWhistle({ samples, rate }) {
  const size = 2048, hop = Math.round(rate / 100), re = new Float64Array(size), im = new Float64Array(size), frames = [];
  const bin = hz => Math.round(hz * size / rate), low = bin(90), from = bin(FROM), to = bin(TO), end = bin(9000);
  for (let start = 0; start + size <= samples.length; start += hop) {
    let energy = 0;
    for (let i = 0; i < size; i++) { const v = samples[start + i]; energy += v * v; re[i] = v * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / size)); im[i] = 0; }
    fft(re, im);
    const power = k => re[k] ** 2 + im[k] ** 2;
    let top = from, all = 1e-12;
    for (let k = low; k <= end; k++) { const p = power(k); all += p; if (k >= from && k <= to && p > power(top)) top = k; }
    let tone = 0;
    for (let k = top - 3; k <= top + 3; k++) tone += power(k);
    let pitch = null;
    if (tone > all * 0.7) {   // nearly all the sound is that one tone
      const [a, b, c] = [top - 1, top, top + 1].map(k => Math.log(power(k) + 1e-20)), bend = a + c - 2 * b;
      pitch = 69 + 12 * Math.log2((top + (bend ? (a - c) / (2 * bend) : 0)) * rate / size / 440);
    }
    frames.push({ pitch, level: Math.sqrt(energy / size) });
  }
  return { frames, step: hop / rate, lead: size / 2 / rate };
}
