// The rough search: tries many speeds, distances, and moments, and keeps the one that lines the tones up best.
// Each guess is held against its mirror image, a pitch that rises just as much, which no passing car can do. Steady tones,
// echoes off the ground, and plain hiss fit both equally well, so only a real drop stands out.
import { pitchShift } from './passCurve.js';
import { lineUp } from './lineUp.js';
import { STEP, BANDS } from './toneMap.js';

// slow: seconds the car needs to cover its side distance. It also sets how long the sound stays loud, so the loudness says
// where to look; a guess that only fits somewhere else is no pass.
const SPEEDS = [], SHARES = [0.4, 0.53, 0.7, 0.9, 1.15];
for (let v = 6; v <= 50; v += 2) SPEEDS.push(v);

// Gives the best guess, how far its drop beats its mirror image in each band (bands) and in all (score), and how far
// the best mirror image beats its drop (chance): with no real pass the two are about the same.
export function findPass({ rows, times, loud, c }) {
  // Half the columns and half the rows are enough for a first look
  const small = [], when = [];
  for (let r = 0; r < rows.length; r += 2) {
    const row = new Float32Array(rows[r].length >> 1);
    let any = 0;
    for (let i = 0; i < row.length; i++) any += Math.abs(row[i] = rows[r][2 * i] + rows[r][2 * i + 1]);
    if (any) { small.push(row); when.push(times[r]); }
  }
  if (small.length < 10) return null;
  const out = new Float32Array(small[0].length), shifts = new Float64Array(small.length), edges = BANDS.map(band => band.map(x => x >> 1));
  const strength = () => {
    lineUp(small, shifts, out, { step: 2 * STEP });
    return edges.map(([a, b]) => { let sum = 0; for (let i = a; i < b; i++) sum += out[i] ** 2; return sum; });
  };
  const line = (sign, v, slow, at) => {
    for (let r = 0; r < shifts.length; r++) shifts[r] = sign * pitchShift(when[r] - at, v, v * slow, c);
    return strength();
  };
  const measure = (v, slow, at) => {
    const drop = line(1, v, slow, at), rise = line(-1, v, slow, at);
    return { v, slow, at, gain: drop.map((x, k) => x - rise[k]) };
  };
  const all = [];
  for (const v of SPEEDS) for (const share of SHARES) {
    const slow = loud.width * share, step = Math.max(0.1, slow * 0.35);
    for (let k = -3; k <= 3; k++) all.push(measure(v, slow, loud.at + k * step));
  }
  // What chance alone does: every half second of sound is moved by a random amount, so nothing lines up on purpose
  const random = dice(), lucky = Array.from({ length: 60 }, () => {
    let move = 0;
    for (let r = 0; r < shifts.length; r++) { if (r % 4 === 0) move = (random() - 0.5) * 0.24; shifts[r] = move; }
    return strength();
  });
  const spread = edges.map((_, k) => {
    const mean = lucky.reduce((s, x) => s + x[k], 0) / lucky.length;
    return Math.sqrt(2 * lucky.reduce((s, x) => s + (x[k] - mean) ** 2, 0) / lucky.length) + 1e-9;
  });
  const over = (x, sign) => x.gain.map((g, k) => sign * g / spread[k]);
  const score = (x, sign) => Math.hypot(...over(x, sign).map(z => Math.max(0, z)));
  const top = sign => {
    let best = null, high = -1;
    const offer = x => { const s = score(x, sign); if (s > high) { high = s; best = x; } };
    all.forEach(offer);
    for (const [dv, ds, dt] of [[1, 1.2, 0.05], [0.5, 1.1, 0.03]]) {
      const mid = best;
      for (const a of [-dv, 0, dv]) for (const b of [1 / ds, 1, ds]) for (const e of [-dt, 0, dt]) offer(measure(mid.v + a, mid.slow * b, mid.at + e));
    }
    return { ...best, score: high, bands: over(best, sign) };
  };
  const best = top(1), luck = top(-1);
  return { v: best.v, d: best.v * best.slow, at: best.at, score: best.score, chance: luck.score, bands: best.bands, ceiling: luck.bands };
}

// The same "random" numbers every time, so the same sound always gives the same answer
function dice() {
  let seed = 7;
  return () => (seed = seed * 48271 % 2147483647) / 2147483647;
}
