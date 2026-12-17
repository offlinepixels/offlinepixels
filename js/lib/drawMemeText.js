// Writes classic meme text on a picture: white capitals with a black outline at the top and bottom, each shrunk until it fits the width.
import { wrapText } from './wrapText.js';

const meme = s => `900 ${s}px Impact, "Anton", "Arial Black", "Helvetica Neue", Arial, sans-serif`;

function block(ctx, text, W, H, atTop, scale, off = { x: 0, y: 0 }) {
  text = text.trim().toUpperCase();
  if (!text) return null;
  const pad = Math.min(W, H) * 0.04, bw = W - pad * 2;
  let f = Math.min(W, H) * 0.13 * scale, lines = [];
  for (let n = 0; n < 40; n++, f *= 0.92) {
    ctx.font = meme(f); lines = wrapText(ctx, text, bw);
    if (lines.length * f * 1.05 <= H * 0.3 && Math.max(...lines.map(l => ctx.measureText(l).width)) <= bw) break;
  }
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(2, f * 0.12); ctx.strokeStyle = '#000'; ctx.fillStyle = '#fff';
  const x = W / 2 + off.x * W, y0 = (atTop ? pad : H - pad - lines.length * f * 1.05) + off.y * H, wide = Math.max(...lines.map(l => ctx.measureText(l).width));
  let y = y0;
  for (const l of lines) { ctx.strokeText(l, x, y); ctx.fillText(l, x, y); y += f * 1.05; }
  return { x: (x - wide / 2 - pad) / W, y: (y0 - pad / 2) / H, w: (wide + pad * 2) / W, h: (y - y0 + pad) / H };
}

// offTop and offBottom move each caption by a share of the picture (dragged by hand); returns the box each covers, so a drag can grab the right one.
export function drawMemeText(ctx, W, H, top, bottom, scale = 1, offTop, offBottom) {
  ctx.save();
  const boxes = { top: block(ctx, top, W, H, true, scale, offTop), bottom: block(ctx, bottom, W, H, false, scale, offBottom) };
  ctx.restore();
  return boxes;
}
