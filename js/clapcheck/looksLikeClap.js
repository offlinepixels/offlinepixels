// Tells one clean clap from talking, a door slam, or two claps in a row. Returns '' when it is a clap, or the plain reason it is not.
import { bandFilter } from './bandFilter.js';

export function looksLikeClap(samples, rate, onset) {
  const size = Math.round(rate * 0.01), x = bandFilter(samples, rate, 500, 0), deep = bandFilter(samples, rate, 0, 350);
  const power = (y, from, n) => { let sum = 0; for (let i = Math.max(0, from); i < from + n && i < y.length; i++) sum += y[i] * y[i]; return sum / n; };
  // A slam is nearly all deep sound
  if (power(deep, onset - size, size * 6) > 2.5 * power(x, onset - size, size * 6)) return 'slam';
  // A clap is loudest almost at once; a voice swells
  const small = Math.round(rate * 0.002), levels = [];
  for (let i = onset - 5 * size; i < onset + 12 * size; i += small) levels.push(power(x, i, small));
  const top = Math.max(...levels), peak = levels.indexOf(top), begin = levels.findIndex(v => v > top * 0.03);
  if ((peak - begin) * small / rate > 0.03) return 'talk';
  // After the clap it only gets quieter, apart from a short, weaker echo
  const from = onset - 5 * size + peak * small, first = power(x, from - (size >> 1), size);
  let least = first, up = 0;
  for (let i = from + size; i + size < x.length; i += size) {
    const p = power(x, i, size);
    if (p < least) least = p;
    else if (p > least * 8 && p > first * 0.01) {
      if (i - from > 0.04 * rate && p > first * 0.25) return 'twice';
      if (++up > 5) return 'talk';
    }
  }
  return '';
}
