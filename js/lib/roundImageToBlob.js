// Cuts an image to a rounded shape (up to a full circle) and saves it as PNG, the format that keeps the cut corners transparent.
import { canvasToBlob } from './canvasToBlob.js';

export function roundImageToBlob(img, percent) {
  const w = img.naturalWidth, h = img.naturalHeight, r = Math.min(w, h) * Math.min(50, Math.max(0, percent)) / 100;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.beginPath();
  ctx.moveTo(r, 0);
  ctx.arcTo(w, 0, w, h, r); ctx.arcTo(w, h, 0, h, r); ctx.arcTo(0, h, 0, 0, r); ctx.arcTo(0, 0, w, 0, r);
  ctx.closePath(); ctx.clip();
  ctx.drawImage(img, 0, 0);
  return canvasToBlob(c, 'image/png');
}
