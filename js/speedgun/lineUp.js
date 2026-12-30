// Shifts every row of the tone map by what a pass at a given speed would do. If the guess is right the tones line up.
import { STEP } from './toneMap.js';

// shifts: one logarithmic shift per row; out gets the sum of the lined up rows. use: which rows, all if left out
export function lineUp(rows, shifts, out, { step = STEP, from = 0, to = rows.length } = {}) {
  out.fill(0);
  for (let r = from; r < to; r++) {
    const move = shifts[r] / step, whole = Math.floor(move), part = move - whole, row = rows[r], a = 1 - part;
    const first = Math.max(0, -whole), last = Math.min(row.length, row.length - 1 - whole);
    for (let c = first; c < last; c++) out[c] += a * row[c + whole] + part * row[c + whole + 1];
  }
  return out;
}
