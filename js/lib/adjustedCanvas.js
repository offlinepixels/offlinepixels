// Draws a picture with a look (one of photoFilters) and the adjust sliders applied, at full size or as a small copy no bigger than max pixels on its long side.
import { newCanvas } from './newCanvas.js';
import { fitSize } from './fitSize.js';
import { filterMatrix } from './filterMatrix.js';
import { applyColorMatrix } from './applyColorMatrix.js';
import { adjustCanvas } from './adjustCanvas.js';
import { photoFilters } from './photoFilters.js';

const LOOKS = Object.fromEntries(photoFilters().map(f => [f.key, f]));

export function adjustedCanvas(img, t, max = 0) {
  const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
  const size = max ? fitSize(w, h, { maxW: max, maxH: max }) : { width: w, height: h };
  const c = newCanvas(Math.min(size.width, w), Math.min(size.height, h), img);
  const look = LOOKS[t.look];
  if (look?.steps.length) applyColorMatrix(c, filterMatrix(look.steps));
  return adjustCanvas(c, t);
}
