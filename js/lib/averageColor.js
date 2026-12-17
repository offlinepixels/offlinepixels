// Why: the photo's own main color, for a plain background that matches the picture instead of plain white or black.
import { newCanvas } from './newCanvas.js';

export function averageColor(img) {
  const d = newCanvas(24, 24, img).getContext('2d').getImageData(0, 0, 24, 24).data;
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 128) continue; r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
  const hex = v => Math.round(v / Math.max(1, n)).toString(16).padStart(2, '0');
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}
