// Turns one recorded clap into its three ring times, or says why it cannot be used: too soft, too loud, or not a clap.
import { BANDS } from './bands.js';
import { bandFilter } from './bandFilter.js';
import { measureDecay } from './measureDecay.js';
import { looksLikeClap } from './looksLikeClap.js';

// Overloaded: samples stuck at the top, or a flat top at any level (some phones squash the sound before the page gets it)
function overloaded(x) {
  let top = 0, full = 0, flat = 0, longest = 0;
  for (const v of x) top = Math.max(top, Math.abs(v));
  for (const v of x) {
    if (Math.abs(v) > 0.985) full++;
    flat = Math.abs(v) > top * 0.997 ? flat + 1 : 0;
    longest = Math.max(longest, flat);
  }
  return full >= 3 || (top > 0.2 && longest >= 5);
}

// noise: the power of the quiet room in each band, from roomNoise. near: roughly where the clap starts, in samples.
export function measureClap(samples, rate, noise, near) {
  let top = 0;
  const until = Math.min(samples.length, near + Math.round(rate * 0.05)), from = Math.max(0, near - Math.round(rate * 0.02));
  for (let i = from; i < until; i++) top = Math.max(top, Math.abs(samples[i]));
  let onset = from;
  while (onset < until - 1 && Math.abs(samples[onset]) < top * 0.35) onset++;

  const out = { problem: looksLikeClap(samples, rate, onset), clipped: overloaded(samples) };
  if (out.problem) return out;
  const tail = Math.round(rate * 0.2);
  for (const { key, from, to, skip, frame, least } of BANDS) {
    const x = bandFilter(samples, rate, from, to), margin = Math.round(rate * 0.02);
    // The room may have grown louder since the quiet check, so the end of the recording counts too
    let sum = 0;
    for (let i = x.length - tail - margin; i < x.length - margin; i++) sum += x[i] * x[i];
    const read = wait => measureDecay(x.subarray(0, x.length - margin), rate, onset + Math.round(wait * rate), Math.max(noise[key], sum / tail), frame, least);
    out[key] = read(skip);
    // In a very dry room the sound is gone almost at once, so look again from a little earlier. Only a short answer counts then.
    if (!out[key].time && key !== 'low') { const early = read(skip * 0.4); if (early.time < 0.25) out[key] = early; }
  }
  if (!out.middle.time) out.problem = out.middle.why === 'uneven' ? 'uneven' : 'soft';
  return out;
}
