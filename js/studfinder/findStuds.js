// Looks along the row of marks for spots that sound more solid than the wall around them.
// marks: one list of knock tones per mark, in order; step: inches between marks.
// Returns { state: 'found' | 'none' | 'uneven', lifts, need, studs: [{ at, from, to, sure, wide }] }, with places in marks counted from 0.
import { quantile } from '../soundrecorder/quantile.js';

const REACH = 10, LEAST = 6, WIDE = 6;   // inches either side to compare with; decibels that count; inches

const middle = list => { const s = [...list].sort((a, b) => a - b), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };

export function findStuds(marks, step) {
  const tones = marks.map(middle), reach = Math.max(3, Math.round(REACH / step));
  // Studs fill a small part of a wall, so the middle value of the neighborhood is the hollow wall
  const lifts = tones.map((t, i) => {
    let from = Math.max(0, i - reach), to = Math.min(tones.length, i + reach + 1);
    if (i < reach) to = Math.min(tones.length, 2 * reach + 1);
    if (i + reach >= tones.length) from = Math.max(0, tones.length - 2 * reach - 1);
    return t - middle(tones.slice(from, to));
  });
  // How much knocks at one and the same mark differ: a lift has to stand clear of that
  const wobble = quantile(marks.map((list, i) => middle(list.map(v => Math.abs(v - tones[i])))), 0.6);
  // How much the hollow wall itself changes from mark to mark
  const rough = middle(lifts.map(Math.abs));
  const need = Math.max(LEAST, wobble * 2.5, rough * 2), studs = [];
  if (wobble > 5) return { state: 'uneven', lifts, need, studs };
  for (let i = 0; i < lifts.length; i++) {
    if (lifts[i] < need) continue;
    let from = i, to = i;
    while (to + 1 < lifts.length && lifts[to + 1] >= need) to++;
    const top = Math.max(...lifts.slice(from, to + 1));
    let sum = 0, weight = 0;
    for (let k = Math.max(0, from - 1); k <= Math.min(lifts.length - 1, to + 1); k++) { const w = Math.max(0, lifts[k]) ** 2; sum += k * w; weight += w; }
    studs.push({ at: sum / weight, from, to, sure: top >= need * 1.6, wide: (to - from) * step >= WIDE });
    i = to;
  }
  return { state: studs.length ? 'found' : 'none', lifts, need, studs };
}
