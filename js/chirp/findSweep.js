// Finds the start chirp in a stream of sound, however faint or echoing, by comparing it with the real one.
import { fft } from '../soundrecorder/fft.js';
import { SWEEP } from './beeps.js';
import { RATE } from './resampleTo8k.js';

const SIZE = 8192, HALF = SIZE / 2, HOP = 2048, LONG = SWEEP.seconds * RATE;
const LOW = Math.floor(SWEEP.from / RATE * SIZE) - 40, HIGH = Math.ceil(SWEEP.to / RATE * SIZE) + 40;
const APART = 0.2 * RATE;      // peaks closer than this are one chirp and its echoes

// Calls onSweep({ at, match }): the sample number where the chirp began, and how alike it was, 0 to 1.
export function findSweep({ least, onSweep }) {
  const shapeRe = new Float64Array(SIZE), shapeIm = new Float64Array(SIZE);
  const climb = (SWEEP.to - SWEEP.from) / SWEEP.seconds / 2;
  let shapePower = 0;
  for (let i = 0; i < LONG; i++) {
    const t = i / RATE;
    shapeRe[i] = Math.sin(2 * Math.PI * (SWEEP.from + climb * t) * t);
  }
  fft(shapeRe, shapeIm);
  for (let k = LOW; k < HIGH; k++) shapePower += shapeRe[k] ** 2 + shapeIm[k] ** 2;
  const heard = new Float32Array(SIZE), re = new Float64Array(SIZE), im = new Float64Array(SIZE);
  const aRe = new Float64Array(HALF), aIm = new Float64Array(HALF), bRe = new Float64Array(HALF), bIm = new Float64Array(HALF);
  let fill = SIZE - HOP, total = 0, best = null;

  function look() {
    let any = 0;
    for (let i = 0; i < SIZE; i++) { re[i] = heard[i]; im[i] = 0; any = Math.max(any, Math.abs(heard[i])); }
    if (any > 1e-6) {
      fft(re, im);
      aRe.fill(0); aIm.fill(0); bRe.fill(0); bIm.fill(0);
      // Only the band of the chirp is kept, which also halves the work of going back to time.
      // Conjugates turn the forward transform into the backward one.
      for (let k = LOW; k < HIGH; k++) {
        aRe[k - LOW] = re[k] * shapeRe[k] + im[k] * shapeIm[k];
        aIm[k - LOW] = -(im[k] * shapeRe[k] - re[k] * shapeIm[k]);
        bRe[k - LOW] = re[k]; bIm[k - LOW] = -im[k];
      }
      fft(aRe, aIm); fft(bRe, bIm);
      const long = LONG / 2, first = (SIZE - LONG - HOP) / 2;
      let power = 1e-12;
      for (let i = first; i < first + long; i++) power += bRe[i] ** 2 + bIm[i] ** 2;
      for (let i = first; i < first + HOP / 2; i++) {
        const match = Math.sqrt((aRe[i] ** 2 + aIm[i] ** 2) * HALF / (power * shapePower));
        const at = total - SIZE + i * 2;
        if (match > least && (!best || match > best.match)) {
          if (best && at - best.at > APART) onSweep(best);
          best = { at, match };
        } else if (best && at - best.at > APART) { onSweep(best); best = null; }
        power += bRe[i + long] ** 2 + bIm[i + long] ** 2 - bRe[i] ** 2 - bIm[i] ** 2;
      }
    } else if (best) { onSweep(best); best = null; }
  }

  return samples => {
    for (let i = 0; i < samples.length; i++) {
      heard[fill++] = samples[i]; total++;
      if (fill === SIZE) { look(); heard.copyWithin(0, HOP); fill = SIZE - HOP; }
    }
  };
}
