// Turns one recorded knock into a single number: how sharp it is compared with how much it booms, in decibels.
// quiet is bandPower() of the empty room. problem is '' or the plain reason the knock cannot be used.
import { bandPower } from './bandPower.js';

export function measureKnock(samples, rate, quiet) {
  const size = Math.round(rate * 0.01), levels = [];
  let top = 0, flat = 0;
  for (const v of samples) { const a = Math.abs(v); top = Math.max(top, a); if (a > 0.985) flat++; }
  for (let i = 0; i + size <= samples.length; i += size) { let sum = 0; for (let j = i; j < i + size; j++) sum += samples[j] ** 2; levels.push(sum); }
  const most = Math.max(...levels), end = levels.slice(-4).reduce((a, b) => a + b, 0) / 4;
  // A part that drowns in the room's own noise counts as no louder than that noise
  const { low, high } = bandPower(samples, rate);
  const result = { tone: 10 * Math.log10(Math.max(high - quiet.high, quiet.high, 1e-16) / Math.max(low - quiet.low, quiet.low, 1e-16)), clipped: flat > 3, problem: '' };
  // A knock is loudest almost at once and has mostly gone after a sixth of a second; a voice or a scrape goes on
  if (levels.indexOf(most) > 7 || end > most * 0.12) result.problem = 'notknock';
  else if (low < quiet.low * 6 && high < quiet.high * 6) result.problem = 'soft';
  return result;
}
