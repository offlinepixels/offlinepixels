// Measures how much of each of the 16 pitches there is, in pieces of 5 thousandths of a second, and remembers a minute.
import { PITCHES } from './beeps.js';
import { RATE } from './resampleTo8k.js';

export const BLOCKS_PER_SECOND = 200;
const LONG = RATE / BLOCKS_PER_SECOND, KEEP = 60 * BLOCKS_PER_SECOND, TURN = 128;
// Every pitch is a multiple of 62.5 Hz, so one small table of a wave serves them all
const WAVE = Float32Array.from({ length: TURN }, (_, i) => Math.cos(2 * Math.PI * i / TURN));
const STEP = PITCHES.map(p => p / 62.5);

export function toneBlocks() {
  const store = new Float32Array(KEEP * 32), one = new Float32Array(LONG);
  let fill = 0, count = 0, phase = 0;
  const blocks = {
    count: () => count,
    add(samples) {
      for (let i = 0; i < samples.length; i++) {
        one[fill++] = samples[i];
        if (fill < LONG) continue;
        const to = count % KEEP * 32;
        for (let k = 0; k < 16; k++) {
          let re = 0, im = 0, turn = phase * STEP[k];
          for (let j = 0; j < LONG; j++, turn += STEP[k]) {
            re += one[j] * WAVE[turn & 127];
            im += one[j] * WAVE[(turn + 32) & 127];
          }
          store[to + k * 2] = re; store[to + k * 2 + 1] = im;
        }
        fill = 0; count++; phase = (phase + LONG) % TURN;
      }
    },
    // A copy of the raw pieces from first on: 16 pairs per block.
    pieces(first, long) {
      const out = new Float32Array(long * 32);
      for (let j = 0; j < long; j++) {
        const at = first + j;
        if (at >= 0 && at > count - KEEP && at < count) out.set(store.subarray(at % KEEP * 32, at % KEEP * 32 + 32), j * 32);
      }
      return out;
    },
    // The wave of every pitch over one beep's time, weighed by shapes (a pair per block and pitch): 16 pairs written to out.
    measure(first, shapes, out, from) {
      const long = shapes.length / 32;
      out.fill(0, from, from + 32);
      if (first < 0 || first <= count - KEEP || first + long > count) return;
      for (let j = 0, at = first % KEEP * 32; j < long; j++, at += 32) {
        if (at === KEEP * 32) at = 0;
        for (let k = 0, w = j * 32; k < 32; k += 2, w += 2) {
          const re = store[at + k], im = store[at + k + 1], x = shapes[w], y = shapes[w + 1];
          out[from + k] += re * x - im * y; out[from + k + 1] += re * y + im * x;
        }
      }
    },
  };
  return blocks;
}
