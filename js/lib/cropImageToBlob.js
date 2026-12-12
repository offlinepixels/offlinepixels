// Cuts a rectangle (in image pixels) out of an image and encodes it.
import { canvasToBlob } from './canvasToBlob.js';

export function cropImageToBlob(img, type, quality, r) {
  const c = document.createElement('canvas');
  c.width = r.w; c.height = r.h;
  c.getContext('2d').drawImage(img, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
  return canvasToBlob(c, type, quality);
}
