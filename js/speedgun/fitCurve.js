// The fine fit: reads each moment's pitch against the lined up tones, then finds the speed, moment, and side distance
// whose curve goes through those points best. Also says how sure the speed is.
import { pitchShift, facing } from './passCurve.js';
import { lineUp } from './lineUp.js';
import { STEP, COLUMNS } from './toneMap.js';

const REACH = Math.round(0.14 / STEP);

// How far each row's tones sit from the pattern, looking up to 14 percent both ways. Rows next to it do not count, so it cannot agree with itself.
export function readPoints(rows, times, weights, shifts) {
  const all = lineUp(rows, shifts, new Float32Array(COLUMNS)), points = [], own = new Float32Array(COLUMNS), part = new Float32Array(COLUMNS);
  for (let r = 0; r < rows.length; r++) {
    if (weights[r] < 0.05) continue;
    lineUp(rows, shifts, own, { from: Math.max(0, r - 3), to: Math.min(rows.length, r + 4) });
    const at = Math.round(shifts[r] / STEP), row = rows[r], match = new Float64Array(2 * REACH + 1);
    let norm = 0, size = 0;
    for (let c = 0; c < COLUMNS; c++) { part[c] = all[c] - own[c]; norm += part[c] ** 2; size += row[c] ** 2; }
    if (!size || !norm) continue;
    let top = 0;
    for (let k = 0; k < match.length; k++) {
      const move = at + k - REACH, first = Math.max(0, -move), last = Math.min(COLUMNS, COLUMNS - move);
      let sum = 0;
      for (let c = first; c < last; c++) sum += part[c] * row[c + move];
      match[k] = sum / Math.sqrt(size * norm);
      if (match[k] > match[top]) top = k;
    }
    if (top === 0 || top === match.length - 1 || match[top] <= 0) continue;
    const a = match[top - 1], b = match[top], e = match[top + 1], bend = a + e - 2 * b;
    points.push({ t: times[r], y: (at + top - REACH + (bend ? (a - e) / (2 * bend) : 0)) * STEP, q: b, w: weights[r] });
  }
  return points;
}

// Least squares with far off points faded out. drift lets the car's own pitch climb or fall steadily as well.
export function fitCurve(points, start, c, drift = false) {
  let p = [start.v, Math.log(start.d), start.at, 0, 0];
  const n = drift ? 5 : 4, value = (p, t) => pitchShift(t - p[2], p[0], Math.exp(p[1]), c) + p[3] + p[4] * (t - p[2]);
  const nudge = [0.02, 0.01, 0.003, 1e-4, 1e-4];
  const spread = p => { const off = points.map(x => Math.abs(x.y - value(p, x.t))).sort((a, b) => a - b); return Math.max(0.0012, 1.48 * off[off.length >> 1]); };
  let scale = spread(p) * 2, inverse, cost = 0, count = 0;
  for (let turn = 0; turn < 25; turn++) {
    const A = Array.from({ length: n }, () => new Float64Array(n)), g = new Float64Array(n);
    cost = count = 0;
    for (const x of points) {
      const off = x.y - value(p, x.t), u = off / (4.5 * scale), w = u * u < 1 ? (1 - u * u) ** 2 * x.q ** 2 * x.w : 0;
      if (!w) continue;
      const slope = nudge.slice(0, n).map((h, i) => { const q = p.slice(); q[i] += h; const m = p.slice(); m[i] -= h; return (value(q, x.t) - value(m, x.t)) / (2 * h); });
      for (let i = 0; i < n; i++) { g[i] += w * slope[i] * off; for (let j = 0; j < n; j++) A[i][j] += w * slope[i] * slope[j]; }
      cost += w * off * off; count += w;
    }
    // Loose reins, so that a value the points say nothing about does not run away
    const rein = [0.0008, 0.02, 0.05, 1e-6, 1e-6];
    for (let i = 0; i < n; i++) A[i][i] += rein[i] * 1e-4 * count + 1e-12;
    inverse = invert(A);
    if (!inverse) return null;
    const move = inverse.map(row => row.reduce((s, x, i) => s + x * g[i], 0));
    const limit = [4, 0.5, 0.3, 0.05, 0.05];
    for (let i = 0; i < n; i++) p[i] += Math.max(-limit[i], Math.min(limit[i], move[i]));
    p[0] = Math.max(1, Math.min(90, p[0]));
    p[1] = Math.max(-1.5, Math.min(4.5, p[1]));
    if (turn < 20) scale = spread(p);
  }
  const noise = count ? Math.sqrt(cost / count) : 1, v = p[0], d = Math.exp(p[1]);
  const inliers = points.filter(x => Math.abs(x.y - value(p, x.t)) < 3 * scale);
  // The longest stretch of time that went its own way: a gear change or a second car shows here
  let astray = 0, since = null;
  for (const x of points) {
    if (inliers.includes(x)) since = null;
    else { since ??= x.t; astray = Math.max(astray, x.t - since); }
  }
  // Rows overlap, so only about a third of them count as separate readings
  return { v, d, at: p[2], base: p[3], drift: p[4], noise, scale, share: inliers.length / points.length, count: inliers.length, astray,
    error: noise * Math.sqrt(3 * inverse[0][0]),
    first: Math.max(0, ...inliers.map(x => facing(x.t - p[2], v, d, c))), last: Math.min(0, ...inliers.map(x => facing(x.t - p[2], v, d, c))) };
}

function invert(M) {
  const n = M.length, A = M.map((row, i) => [...row, ...Array.from({ length: n }, (_, j) => +(i === j))]);
  for (let i = 0; i < n; i++) {
    let best = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[best][i])) best = r;
    if (Math.abs(A[best][i]) < 1e-18) return null;
    [A[i], A[best]] = [A[best], A[i]];
    const by = A[i][i];
    for (let c = 0; c < 2 * n; c++) A[i][c] /= by;
    for (let r = 0; r < n; r++) if (r !== i) { const f = A[r][i]; for (let c = 0; c < 2 * n; c++) A[r][c] -= f * A[i][c]; }
  }
  return A.map(row => row.slice(n));
}
