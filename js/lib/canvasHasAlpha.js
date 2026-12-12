// Tells whether a canvas has any see-through pixels (checked on a small copy, which is fast and good enough).
import { newCanvas } from './newCanvas.js';

export function canvasHasAlpha(canvas) {
  const s = Math.min(1, 256 / Math.max(canvas.width, canvas.height));
  const d = newCanvas(canvas.width * s, canvas.height * s, canvas).getContext('2d', { willReadFrequently: true }).getImageData(0, 0, Math.max(1, Math.round(canvas.width * s)), Math.max(1, Math.round(canvas.height * s))).data;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 250) return true;
  return false;
}
