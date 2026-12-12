// Puts raw RGBA pixels (from a decoder library) onto a canvas.
import { newCanvas } from './newCanvas.js';

export function rgbaToCanvas(rgba, w, h) {
  const c = newCanvas(w, h);
  c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rgba.buffer, rgba.byteOffset, w * h * 4), w, h), 0, 0);
  return c;
}
