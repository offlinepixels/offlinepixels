// Cuts a rectangle (in image pixels) out of an image and encodes it; a circle or oval shape keeps only the round part, leaving the corners see-through.
import { canvasToBlob } from './canvasToBlob.js';

export function cropImageToBlob(img, type, quality, r, shape = 'rect') {
  const c = document.createElement('canvas'), ctx = c.getContext('2d');
  c.width = r.w; c.height = r.h;
  if (shape !== 'rect') { ctx.beginPath(); ctx.ellipse(r.w / 2, r.h / 2, r.w / 2, r.h / 2, 0, 0, Math.PI * 2); ctx.clip(); }
  ctx.drawImage(img, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
  return canvasToBlob(c, type, quality);
}
