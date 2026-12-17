// Turns dark ink on white into ink on a see-through background: each pixel's darkness becomes how solid it is, in one ink color, so edges stay smooth on any page.
import { newCanvas } from './newCanvas.js';

export function inkToTransparent(src, color = '#111111') {
  const c = newCanvas(src.width, src.height, src), ctx = c.getContext('2d', { willReadFrequently: true });
  const id = ctx.getImageData(0, 0, c.width, c.height), d = id.data;
  const r = parseInt(color.slice(1, 3), 16), g = parseInt(color.slice(3, 5), 16), b = parseInt(color.slice(5, 7), 16);
  for (let i = 0; i < d.length; i += 4) {
    const dark = 255 - (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11);
    d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = dark < 20 ? 0 : Math.min(255, (dark - 20) * 1.35);
  }
  ctx.putImageData(id, 0, 0);
  return c;
}
