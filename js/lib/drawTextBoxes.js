// Draws free text boxes on a picture: each has its own words (several lines), font, size, color, outline, optional highlight box behind it, alignment, and turn; positions are shares of the picture so they hold at any size. Returns each box's outline on the picture, as shares, so a tap or drag can find it.
import { DESIGN_FONTS } from './designFonts.js';
import { outlinedText } from './outlinedText.js';

export function drawTextBoxes(ctx, W, H, list) {
  const hits = [];
  for (const t of list) {
    const lines = t.text.split('\n'), size = Math.max(4, t.size * Math.min(W, H)), lh = size * 1.18;
    ctx.save();
    ctx.font = DESIGN_FONTS[t.font](size); ctx.textBaseline = 'middle'; ctx.textAlign = t.align;
    const wide = Math.max(1, ...lines.map(l => ctx.measureText(l).width)), tall = lines.length * lh, pad = size * 0.3;
    const cx = t.x * W, cy = t.y * H, a = t.turn * Math.PI / 180;
    ctx.translate(cx, cy); ctx.rotate(a);
    const left = -wide / 2, lineX = t.align === 'left' ? left : t.align === 'right' ? -left : 0;
    if (t.box) {
      ctx.fillStyle = t.boxColor;
      ctx.beginPath(); ctx.roundRect(left - pad, -tall / 2 - pad * 0.6, wide + pad * 2, tall + pad * 1.2, pad * 0.8); ctx.fill();
    }
    ctx.fillStyle = t.color;
    lines.forEach((l, i) => outlinedText(ctx, l, lineX, -tall / 2 + lh * (i + 0.5), size, t.stroke, t.strokeColor));
    ctx.restore();
    // The turned box's corners, and the upright box around them, for hit tests.
    const hw = wide / 2 + pad, hh = tall / 2 + pad * 0.6, cs = Math.cos(a), sn = Math.sin(a);
    const xs = [-1, 1].flatMap(sx => [-1, 1].map(sy => cx + sx * hw * cs - sy * hh * sn)), ys = [-1, 1].flatMap(sx => [-1, 1].map(sy => cy + sx * hw * sn + sy * hh * cs));
    hits.push({ x: Math.min(...xs) / W, y: Math.min(...ys) / H, w: (Math.max(...xs) - Math.min(...xs)) / W, h: (Math.max(...ys) - Math.min(...ys)) / H });
  }
  return hits;
}
