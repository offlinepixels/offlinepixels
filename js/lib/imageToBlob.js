// Re-encodes an image via canvas, optionally at a new size.
import { canvasToBlob } from './canvasToBlob.js';

export function imageToBlob(img, type, quality, width = img.naturalWidth, height = img.naturalHeight) {
  const c = document.createElement('canvas');
  c.width = width; c.height = height;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, width, height);
  return canvasToBlob(c, type, quality);
}
