// Puts a canvas on a solid background color, for formats that cannot store transparency (JPG, BMP).
import { newCanvas } from './newCanvas.js';

export function flattenCanvas(canvas, color) {
  const c = newCanvas(canvas.width, canvas.height), ctx = c.getContext('2d');
  ctx.fillStyle = color; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(canvas, 0, 0);
  return c;
}
