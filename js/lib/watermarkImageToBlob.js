// Draws an image with semi-transparent text on top (one spot or tiled across) and encodes it.
import { canvasToBlob } from './canvasToBlob.js';

export function watermarkImageToBlob(img, type, quality, { text, where, opacity, sizePct, color }) {
  const c = document.createElement('canvas'), w = c.width = img.naturalWidth, h = c.height = img.naturalHeight;
  const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0);
  const size = Math.max(8, Math.round(Math.min(w, h) * sizePct / 100)), pad = size * 0.8;
  ctx.font = `bold ${size}px system-ui, sans-serif`; ctx.globalAlpha = opacity;
  ctx.fillStyle = color; ctx.strokeStyle = color === '#ffffff' ? '#000' : '#fff'; ctx.lineWidth = Math.max(1, size / 16);
  const stamp = (x, y) => { ctx.strokeText(text, x, y); ctx.fillText(text, x, y); };
  if (where === 'tile') {
    const tw = ctx.measureText(text).width + size * 2, step = size * 4;
    ctx.translate(w / 2, h / 2); ctx.rotate(-Math.PI / 6); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const r = Math.hypot(w, h) / 2;
    for (let y = -r, row = 0; y <= r; y += step, row++) for (let x = -r - tw; x <= r; x += tw) stamp(x + (row % 2) * tw / 2, y);
  } else {
    const [v, hz] = where.split('-');
    ctx.textAlign = hz === 'left' ? 'left' : hz === 'right' ? 'right' : 'center';
    ctx.textBaseline = v === 'top' ? 'top' : v === 'bottom' ? 'bottom' : 'middle';
    stamp(hz === 'left' ? pad : hz === 'right' ? w - pad : w / 2, v === 'top' ? pad : v === 'bottom' ? h - pad : h / 2);
  }
  return canvasToBlob(c, type, quality);
}
