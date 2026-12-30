// Puts the claps together: the middle value of the three that agree best, how far apart they were, and whether one more clap is needed.
import { BANDS } from './bands.js';

const ENOUGH = 3, MOST = 5, APART = 0.25;
const middleOf = values => { const v = [...values].sort((a, b) => a - b), n = v.length; return (v[(n - 1) >> 1] + v[n >> 1]) / 2; };
const range = values => Math.max(...values) - Math.min(...values);

export function combineClaps(claps) {
  if (claps.length < ENOUGH) return { more: true };
  const sorted = [...claps].sort((a, b) => a.middle.time - b.middle.time);
  let best = sorted.slice(0, ENOUGH);
  for (let i = 1; i + ENOUGH <= sorted.length; i++) {
    const three = sorted.slice(i, i + ENOUGH);
    if (three[2].middle.time - three[0].middle.time < best[2].middle.time - best[0].middle.time) best = three;
  }
  const out = { claps: claps.length, clipped: best.some(c => c.clipped) };
  for (const { key } of BANDS) {
    const times = best.map(c => c[key].time).filter(Boolean);
    const time = times.length >= 2 ? middleOf(times) : 0, spread = times.length >= 2 ? range(times) : 0;
    // Low and high readings that jump around are not shown as a number
    out[key] = !time ? { why: best.some(c => c[key].why === 'uneven') ? 'uneven' : 'hidden' }
      : key !== 'middle' && spread > time * 0.6 ? { why: 'uneven' } : { time, spread };
  }
  out.agree = out.middle.spread <= out.middle.time * APART;
  out.more = !out.agree && claps.length < MOST;
  return out;
}
