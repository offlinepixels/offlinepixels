// Draws a collage: each photo fills its cell (cropped around its own focus point), on a background color, with gaps and rounded corners.
import { collageCells } from './collageCells.js';
import { drawCover } from './drawCover.js';

// o: { W, H, layout, gap (share of the shorter side), radius (share of a cell's shorter side), bg (a color, or 'clear'), focus: [{x,y}] per photo }
export function drawCollage(canvas, imgs, o) {
  canvas.width = Math.round(o.W); canvas.height = Math.round(o.H);
  const ctx = canvas.getContext('2d'), gap = Math.round(Math.min(o.W, o.H) * o.gap);
  ctx.clearRect(0, 0, o.W, o.H);
  if (o.bg !== 'clear') { ctx.fillStyle = o.bg; ctx.fillRect(0, 0, o.W, o.H); }
  const cells = collageCells(imgs.length, o.layout, o.W, o.H, gap);
  cells.forEach((c, i) => {
    const x = Math.round(c.x), y = Math.round(c.y), w = Math.round(c.x + c.w) - x, h = Math.round(c.y + c.h) - y;
    if (w < 1 || h < 1) return;
    ctx.save();
    ctx.beginPath(); ctx.roundRect(x, y, w, h, Math.min(w, h) * o.radius); ctx.clip();
    ctx.translate(x, y);
    drawCover(ctx, imgs[i], w, h, o.focus?.[i]);
    ctx.restore();
  });
  return cells;
}
