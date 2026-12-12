// Draws an image onto a larger canvas filled with one color, which leaves a border of that color around it.
import { canvasToBlob } from './canvasToBlob.js';

export function borderImageToBlob(img, type, quality, size, color) {
  const c = document.createElement('canvas');
  c.width = img.naturalWidth + size * 2; c.height = img.naturalHeight + size * 2;
  const ctx = c.getContext('2d');
  ctx.fillStyle = color; ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, size, size);
  return canvasToBlob(c, type, quality);
}
