// Draws a quote card: a color, gradient, or dimmed photo behind a quote that is wrapped and sized to fill the card, with big quote marks, the author, and a handle.
// o.tx and o.ty move the quote by a share of the card (dragged by hand); returns the box it covers, as shares of the card.
import { DESIGN_FONTS } from './designFonts.js';
import { wrapText } from './wrapText.js';
import { drawCover } from './drawCover.js';
import { outlinedText } from './outlinedText.js';

const small = s => `600 ${s}px system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif`;
const widest = (ctx, lines) => Math.max(0, ...lines.map(l => ctx.measureText(l).width));

export function drawQuoteCard(ctx, W, H, o, img, focus, safe = [0, 0, 0, 0]) {
  if (o.bg === 'photo' && img) {
    // The photo is tinted with the card's colors (black by default), so the words stay easy to read.
    drawCover(ctx, img, W, H, focus);
    const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, o.c1); g.addColorStop(1, o.c2);
    ctx.globalAlpha = o.dim; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
  } else if (o.bg === 'gradient') {
    const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, o.c1); g.addColorStop(1, o.c2);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  } else { ctx.fillStyle = o.c1; ctx.fillRect(0, 0, W, H); }

  const edge = Math.min(W, H) * 0.1;
  const top = Math.max(edge, safe[0] * H), right = Math.max(edge, safe[1] * W), bottom = Math.max(edge, safe[2] * H), left = Math.max(edge, safe[3] * W);
  const bw = W - left - right, bh = H - top - bottom, font = DESIGN_FONTS[o.font] || DESIGN_FONTS.serif;
  const quote = (o.font === 'poster' ? o.quote.toUpperCase() : o.quote).trim(), author = o.author.trim(), handle = o.handle.trim();
  const fs = Math.min(W, H) * 0.034;
  const foot = (author ? fs * 2.6 : 0) + (handle ? fs * 2 : 0);
  // Grow the quote as large as the card allows, then shrink until every line fits.
  let f = Math.min(Math.sqrt(bw * bh) * 0.16, bh * 0.3) * (o.size || 1), lines = [], markH = 0, blockH = 0;
  for (let n = 0; n < 50; n++, f *= 0.93) {
    ctx.font = font(f); lines = quote ? wrapText(ctx, quote, bw) : [];
    markH = o.marks && quote ? f * 1.1 : 0;
    blockH = markH + lines.length * f * 1.2 + foot;
    if (widest(ctx, lines) <= bw && blockH <= bh) break;
  }
  const x = (o.align === 'left' ? left : left + bw / 2) + (o.tx || 0) * W, y0 = top + (bh - blockH) / 2 + (o.ty || 0) * H;
  let y = y0, wide = widest(ctx, lines);
  ctx.textAlign = o.align === 'left' ? 'left' : 'center'; ctx.textBaseline = 'top';
  if (markH) {
    ctx.font = `700 ${f * 2.2}px Georgia, "Times New Roman", serif`; ctx.fillStyle = o.accent;
    outlinedText(ctx, '“', x, y - f * 0.25, f * 2.2, o.stroke * 0.5, o.strokeColor);
    y += markH;
  }
  ctx.fillStyle = o.text; ctx.font = font(f);
  for (const l of lines) { outlinedText(ctx, l, x, y, f, o.stroke, o.strokeColor); y += f * 1.2; }
  if (author) {
    y += fs * 0.9;
    const rule = fs * 1.6;
    ctx.fillStyle = o.accent;
    ctx.fillRect(o.align === 'left' ? x : x - rule / 2, y, rule, Math.max(2, fs * 0.12));
    y += fs * 0.6;
    ctx.fillStyle = o.text; ctx.font = small(fs);
    wide = Math.max(wide, ctx.measureText(author).width);
    outlinedText(ctx, author, x, y, fs, o.stroke, o.strokeColor); y += fs * 1.1;
  }
  if (handle) {
    ctx.globalAlpha = 0.75; ctx.fillStyle = o.text; ctx.font = small(fs * 0.85); ctx.textAlign = 'center';
    ctx.fillText(handle, W / 2, H - bottom + (bottom - fs * 0.85) / 2);
    ctx.globalAlpha = 1;
  }
  if (!quote && !author) return null;
  const pad = fs;
  return { x: ((o.align === 'left' ? x : x - wide / 2) - pad) / W, y: (y0 - pad) / H, w: (wide + pad * 2) / W, h: (y - y0 + pad * 2) / H };
}
