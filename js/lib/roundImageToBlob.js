// Saves an image cut to rounded corners or a circle as PNG (or WebP), formats that keep the cut corners see-through.
import { canvasToBlob } from './canvasToBlob.js';
import { roundCanvas } from './roundCanvas.js';

export function roundImageToBlob(img, percent, circle = false, type = 'image/png', quality, border = 0, paint) {
  return canvasToBlob(roundCanvas(img, percent, circle, 1, border, paint), type, quality);
}
