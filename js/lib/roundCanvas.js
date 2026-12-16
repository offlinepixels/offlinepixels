// Cuts an image to rounded corners (up to an oval) or a perfect circle from its middle, on a see-through canvas, with an optional border along the cut edge (one color, a gradient, or a color per corner). The border width is a percent of the shorter side, so it looks the same on big and small images. A scale below 1 makes a small copy for previews.
import { roundBorderFill } from './roundBorderFill.js';

export function roundCanvas(img, percent, circle = false, scale = 1, border = 0, paint = { fill: 'solid', color: '#ffffff' }) {
  const W = img.naturalWidth || img.width, H = img.naturalHeight || img.height;
  // A circle uses the largest square in the middle of the picture.
  const side = Math.min(W, H), sx = circle ? (W - side) / 2 : 0, sy = circle ? (H - side) / 2 : 0, w = circle ? side : W, h = circle ? side : H;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * scale)); c.height = Math.max(1, Math.round(h * scale));
  const cw = c.width, ch = c.height, r = circle ? cw / 2 : Math.min(cw, ch) * Math.min(50, Math.max(0, percent)) / 100;
  const ctx = c.getContext('2d');
  ctx.beginPath();
  if (circle) ctx.arc(cw / 2, ch / 2, cw / 2, 0, Math.PI * 2);
  else { ctx.moveTo(r, 0); ctx.arcTo(cw, 0, cw, ch, r); ctx.arcTo(cw, ch, 0, ch, r); ctx.arcTo(0, ch, 0, 0, r); ctx.arcTo(0, 0, cw, 0, r); }
  ctx.closePath(); ctx.clip();
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, w, h, 0, 0, cw, ch);
  // The clip keeps the outer half of the line off the canvas, so the border sits inside the edge and the size stays the same.
  const b = Math.min(cw, ch) * Math.min(25, Math.max(0, border)) / 100;
  if (b > 0) { ctx.lineWidth = b * 2; ctx.strokeStyle = ctx.createPattern(roundBorderFill(cw, ch, paint), 'no-repeat'); ctx.stroke(); }
  return c;
}
