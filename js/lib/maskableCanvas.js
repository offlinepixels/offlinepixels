// Draws an icon inside the middle 80 percent of a filled square, so Android can crop it to a circle or rounded shape without cutting the logo.
import { squareCanvas } from './squareCanvas.js';

export function maskableCanvas(img, size, background) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d'), inner = Math.round(size * 0.8), pad = (size - inner) / 2;
  ctx.fillStyle = background; ctx.fillRect(0, 0, size, size);
  ctx.drawImage(squareCanvas(img, inner), pad, pad);
  return c;
}
