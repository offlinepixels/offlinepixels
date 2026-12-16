// Draws an image with its watermark at full size and encodes it.
import { canvasToBlob } from './canvasToBlob.js';
import { drawWatermark } from './drawWatermark.js';

export function watermarkImageToBlob(img, type, quality, opts) {
  const c = document.createElement('canvas'), w = c.width = img.naturalWidth, h = c.height = img.naturalHeight;
  const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0);
  drawWatermark(ctx, w, h, opts);
  return canvasToBlob(c, type, quality);
}
