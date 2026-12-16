// Draws an image with its watermark at full size and saves it in the chosen format (png, jpeg, webp, avif, gif, bmp, tiff).
import { encodeCanvas } from './encodeCanvas.js';
import { drawWatermark } from './drawWatermark.js';

export function watermarkImageToBlob(img, fmt, quality, opts) {
  const c = document.createElement('canvas'), w = c.width = img.naturalWidth, h = c.height = img.naturalHeight;
  const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0);
  drawWatermark(ctx, w, h, opts);
  return encodeCanvas(c, fmt, { quality });
}
