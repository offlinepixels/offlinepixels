// Takes a quick look at a picked image (format, size, transparency, frames, pages, or layers) and makes a thumbnail for the queue.
import { decodeImageFile } from './decodeImageFile.js';
import { canvasHasAlpha } from './canvasHasAlpha.js';
import { newCanvas } from './newCanvas.js';

const seen = new WeakMap();
export function probeImage(file) {
  if (!seen.has(file)) seen.set(file, decodeImageFile(file).then(async d => {
    const c = d.frames[0].canvas, s = Math.min(1, 640 / Math.max(c.width, c.height));
    const big = d.type === 'svg' ? (await decodeImageFile(file, { svgWidth: 640 })).frames[0].canvas : null;
    return { type: d.type, kind: d.kind, total: d.total, width: c.width, height: c.height, alpha: canvasHasAlpha(c), thumb: big || newCanvas(c.width * s, c.height * s, c) };
  }));
  return seen.get(file);
}
