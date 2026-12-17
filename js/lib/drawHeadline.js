// Writes a headline (and an optional smaller line) onto a design, wrapped and shrunk until it fits inside the frame's safe margins, with a fade or band behind it so it reads on any photo.
// t.tx and t.ty move it by a share of the frame (dragged by hand); returns the box it covers, as shares of the frame, so a drag can grab it.
import { DESIGN_FONTS as FONTS } from './designFonts.js';
import { wrapText as wrap } from './wrapText.js';
import { outlinedText } from './outlinedText.js';
const subFont = s => `500 ${s}px system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif`;

const widest = (ctx, lines) => Math.max(0, ...lines.map(l => ctx.measureText(l).width));

export function drawHeadline(ctx, W, H, t, safe = [0, 0, 0, 0]) {
  const head = (t.font === 'poster' ? t.headline.toUpperCase() : t.headline).trim(), sub = (t.sub || '').trim();
  if (!head && !sub) return null;
  const edge = Math.min(W, H) * 0.06;
  const top = Math.max(edge, safe[0] * H), right = Math.max(edge, safe[1] * W), bottom = Math.max(edge, safe[2] * H), left = Math.max(edge, safe[3] * W);
  const bw = W - left - right, room = (H - top - bottom) * (t.place === 'middle' ? 0.8 : 0.55);
  const font = FONTS[t.font] || FONTS.sans;
  let f = Math.min(Math.sqrt(bw * (H - top - bottom)) * 0.1, (H - top - bottom) * 0.22) * (t.size || 1), hl = [], sl = [], fs, blockH, hw = 0, sw = 0;
  // Shrink until every line fits the width and the block fits the room left between the margins.
  for (let n = 0; n < 40; n++, f *= 0.92) {
    fs = Math.max(f * 0.5, Math.min(W, H) * 0.035 * (t.size || 1));
    ctx.font = font(f); hl = head ? wrap(ctx, head, bw) : [];
    hw = widest(ctx, hl);
    ctx.font = subFont(fs); sl = sub ? wrap(ctx, sub, bw) : [];
    sw = widest(ctx, sl);
    blockH = hl.length * f * 1.12 + (sub ? (head ? f * 0.35 : 0) + sl.length * fs * 1.3 : 0);
    if (hw <= bw && sw <= bw && blockH <= room) break;
  }
  const y0 = (t.place === 'top' ? top : t.place === 'middle' ? top + (H - top - bottom - blockH) / 2 : H - bottom - blockH) + (t.ty || 0) * H;
  const pad = f * 0.45;
  ctx.save();
  if (t.look === 'band') {
    ctx.globalAlpha = 0.82; ctx.fillStyle = t.bandColor; ctx.fillRect(0, y0 - pad, W, blockH + pad * 2);
  } else if (t.look === 'fade') {
    const rgb = t.bandColor;
    if (t.place === 'middle') { ctx.globalAlpha = 0.4; ctx.fillStyle = rgb; ctx.fillRect(0, 0, W, H); }
    else {
      const a = t.place === 'top' ? 0 : H, b = t.place === 'top' ? Math.min(H, y0 + blockH + pad * 3) : Math.max(0, y0 - pad * 3);
      const g = ctx.createLinearGradient(0, a, 0, b);
      g.addColorStop(0, rgb); g.addColorStop(1, `${rgb}00`);
      ctx.globalAlpha = 0.8; ctx.fillStyle = g; ctx.fillRect(0, Math.min(a, b), W, Math.abs(b - a));
    }
  }
  ctx.globalAlpha = 1; ctx.fillStyle = t.textColor; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  const cx = left + bw / 2 + (t.tx || 0) * W;
  let y = y0;
  ctx.font = font(f);
  for (const l of hl) { outlinedText(ctx, l, cx, y + f * 0.04, f, t.stroke, t.strokeColor); y += f * 1.12; }
  if (sub) {
    if (head) y += f * 0.35;
    ctx.font = subFont(fs);
    for (const l of sl) { outlinedText(ctx, l, cx, y, fs, t.stroke, t.strokeColor); y += fs * 1.3; }
  }
  ctx.restore();
  const wide = Math.max(hw, sw);
  return { x: (cx - wide / 2 - pad) / W, y: (y0 - pad) / H, w: (wide + pad * 2) / W, h: (blockH + pad * 2) / H };
}
