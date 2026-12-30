// The two second listen before any clap: how loud the empty room is in each part of the sound, and whether that is too loud to measure in.
import { BANDS } from './bands.js';
import { bandFilter } from './bandFilter.js';
import { quantile } from '../soundrecorder/quantile.js';

const TOO_NOISY = -48, A_LITTLE = -58;   // against the loudest the microphone can take, in decibels

export function roomNoise(samples, rate) {
  const power = {}, size = Math.round(rate * 0.1);
  let loud = -200;
  for (const { key, from, to } of BANDS) {
    const x = bandFilter(samples, rate, from, to), frames = [];
    for (let i = size; i + size <= x.length - size; i += size) {
      let sum = 0;
      for (let j = i; j < i + size; j++) sum += x[j] * x[j];
      frames.push(sum / size);
    }
    power[key] = Math.max(1e-14, frames.reduce((a, b) => a + b, 0) / frames.length);
    // Low rumble only spoils the low reading, so it does not stop the check
    if (key !== 'low') loud = Math.max(loud, 10 * Math.log10(quantile(frames, 0.9) + 1e-20));
  }
  const dead = samples.every(v => v === 0);
  return { power, loud, state: dead ? 'dead' : loud > TOO_NOISY ? 'noisy' : loud > A_LITTLE ? 'some' : 'quiet' };
}
