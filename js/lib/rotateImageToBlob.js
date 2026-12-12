// Rotates (0, 90, 180, 270 clockwise) and optionally flips an image, then encodes it.
import { canvasToBlob } from './canvasToBlob.js';

export function rotateImageToBlob(img, type, quality, deg, flipH, flipV) {
  const w = img.naturalWidth, h = img.naturalHeight, side = deg % 180 !== 0;
  const c = document.createElement('canvas');
  c.width = side ? h : w; c.height = side ? w : h;
  const ctx = c.getContext('2d');
  ctx.translate(c.width / 2, c.height / 2);
  ctx.rotate(deg * Math.PI / 180);
  ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
  ctx.drawImage(img, -w / 2, -h / 2);
  return canvasToBlob(c, type, quality);
}
