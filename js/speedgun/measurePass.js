// Puts one pass through the whole measurement: tone map, rough search, fine fit, and the same fit again in separate pitch
// bands and with a drifting engine. It only measures; whether a number may be shown is up to judgePass.
import { toneMap, BANDS } from './toneMap.js';
import { findPass } from './findPass.js';
import { readPoints, fitCurve } from './fitCurve.js';
import { pitchShift } from './passCurve.js';
import { soundSpeed } from './soundSpeed.js';
import { quantile } from '../soundrecorder/quantile.js';

const MIN_POINTS = 14, CLEAR = 4.5;   // CLEAR: how far above chance a band must be to be used

export function measurePass(samples, rate, celsius) {
  const c = soundSpeed(celsius), map = toneMap(samples, rate);
  if (map.rows.length < 40) return { reason: 'short' };
  const loud = loudness(map.level, map.times);
  if (!(loud.top > 0)) return { reason: 'quiet' };
  // Sound from long before or after the loudest moment belongs to something else
  const keep = map.times.map((t, r) => r).filter(r => Math.abs(map.times[r] - loud.at) < 7);
  const rows = keep.map(r => map.rows[r]), times = keep.map(r => map.times[r]);
  const rough = findPass({ rows, times, loud, c });
  if (!rough) return { reason: 'quiet', loud, c };
  const used = BANDS.map((_, k) => k).filter(k => rough.bands[k] > CLEAR && rough.bands[k] > 1.1 * rough.ceiling[k]);
  if (!used.length) return { reason: 'weak', rough, loud, c };

  // The fit looks at the clear bands only
  const refine = (start, use, turns) => {
    const part = rows.map(row => { const out = new Float32Array(row.length); for (const k of use) out.set(row.subarray(...BANDS[k]), BANDS[k][0]); return out; });
    const weights = keep.map(r => Math.max(...use.map(k => map.sure[k][r])));
    let fit = start, points = [];
    for (let k = 0; k < turns; k++) {
      points = readPoints(part, times, weights, times.map(t => pitchShift(t - fit.at, fit.v, fit.d, c)));
      if (points.length < MIN_POINTS) return null;
      fit = fitCurve(points, fit, c);
      if (!fit) return null;
    }
    return { ...fit, points, match: quantile(points.map(p => p.q), 0.5) };
  };
  const fit = refine(rough, used, 4);
  if (!fit) return { reason: 'weak', rough, loud, c };
  const drifting = fitCurve(fit.points, fit, c, true) || fit;
  const bands = used.length < 2 ? [] : used.map(k => {
    const { points, ...band } = refine(fit, [k], 2) || {};
    return points ? { k, ...band } : null;
  }).filter(Boolean);
  return { c, rough, used, fit, drifting, bands, loud, extra: extraSound(map.level, map.times, loud, fit) };
}

// How much louder it got than one car on this curve can explain, as a share of the loudest moment: a second car, or a gust
function extraSound(level, times, loud, { v, d, at }) {
  const turn = Math.max(0.12, d / v), near = 1 / (1 + ((loud.at - at) / turn) ** 2);
  let most = 0;
  for (let i = 2; i < level.length - 2; i++) {
    const heard = (level[i - 2] + level[i - 1] + level[i] + level[i + 1] + level[i + 2]) / 5 / loud.top;
    // The nearest moment within a quarter second counts, since the middle is smeared by the measuring itself
    const away = Math.max(0, Math.abs(times[i] - at) - 0.25);
    most = Math.max(most, heard - 1 / (1 + (away / turn) ** 2) / near);
  }
  return most;
}

// When it was loudest, how long it stayed within half of that power (halfway spread, in seconds), and whether it had two clear peaks
function loudness(level, times) {
  const smooth = level.map((_, i) => { let sum = 0, n = 0; for (let k = -2; k <= 2; k++) if (level[i + k] !== undefined) { sum += level[i + k]; n++; } return sum / n; });
  let top = 0;
  smooth.forEach((v, i) => { if (v > smooth[top]) top = i; });
  let a = top, b = top;
  while (a > 0 && smooth[a] > smooth[top] / 2) a--;
  while (b < smooth.length - 1 && smooth[b] > smooth[top] / 2) b++;
  // A second peak: another rise to a quarter of the loudest after the sound had dropped to under half of that rise
  let second = 0;
  for (const way of [-1, 1]) {
    let low = smooth[top];
    for (let i = top + way; i >= 0 && i < smooth.length; i += way) {
      low = Math.min(low, smooth[i]);
      if (smooth[i] > 2 * low) second = Math.max(second, smooth[i] / smooth[top]);
    }
  }
  return { at: times[top], top: smooth[top], width: (times[b] - times[a]) / 2, second, before: times[top] - times[0], after: times[times.length - 1] - times[top] };
}
