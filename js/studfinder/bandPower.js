// How much sound there is in the low (hollow boom) and the high (sharp knock) part of a short recording.
import { fft } from '../soundrecorder/fft.js';

const LOW = [70, 350], HIGH = [500, 4000];

export function bandPower(samples, rate) {
  let n = 1024; while (n < samples.length) n *= 2;
  const re = new Float64Array(n), im = new Float64Array(n), fade = Math.round(samples.length * 0.1);
  let mean = 0; for (const v of samples) mean += v / samples.length;
  samples.forEach((v, i) => { re[i] = (v - mean) * Math.min(1, (i + 1) / fade, (samples.length - i) / fade); });
  fft(re, im);
  const sum = ([from, to]) => { let all = 0; for (let k = Math.ceil(from * n / rate); k <= to * n / rate; k++) all += re[k] ** 2 + im[k] ** 2; return all / samples.length / n; };   // per second of sound, so short and long recordings compare
  return { low: sum(LOW), high: sum(HIGH) };
}
