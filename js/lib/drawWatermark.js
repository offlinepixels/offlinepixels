import { fontString } from './watermarkFonts.js';

// Stamps a semi-transparent watermark, text or a logo picture, on a canvas that already holds the photo (one spot or tiled across), sized to the canvas so a small preview matches the saved file.
export function drawWatermark(ctx, w, h, opts) {
  const { kind = 'text', text, logo, where, opacity, sizePct, color } = opts;
  const isLogo = kind === 'logo';
  if (isLogo ? !logo : !text) return null;
  ctx.save();
  ctx.globalAlpha = opacity;
  let bw, bh, stamp;
  if (isLogo) {
    // The logo is sized as a share of the photo's width and keeps its own shape.
    const lw = logo.naturalWidth || logo.width, lh = logo.naturalHeight || logo.height;
    bw = Math.max(4, w * sizePct / 100); bh = bw * lh / lw;
    stamp = (x, y) => ctx.drawImage(logo, x - bw / 2, y - bh / 2, bw, bh);
  } else {
    const size = Math.max(8 * Math.min(1, Math.min(w, h) / 160), Math.round(Math.min(w, h) * sizePct / 100));
    ctx.font = fontString(opts, size); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = color; ctx.strokeStyle = color === '#ffffff' ? '#000' : '#fff'; ctx.lineWidth = Math.max(1, size / 16);
    bw = ctx.measureText(text).width; bh = size;
    stamp = (x, y) => { ctx.strokeText(text, x, y); ctx.fillText(text, x, y); };
  }
  const pad = Math.max(isLogo ? Math.min(w, h) * 0.03 : bh * 0.8, 2);
  // A spot dragged by hand is kept as a share of the width and height (0 to 1), so it lands in the same place on the full size file.
  const px = (opts.x ?? 0.5) * w, py = (opts.y ?? 0.5) * h;
  let at;
  if (where === 'tile') {
    const gx = bw + Math.max(bh, bw * 0.4) * 2, gy = bh * (isLogo ? 2.2 : 4);
    ctx.translate(px, py); ctx.rotate(-Math.PI / 6);
    const r = Math.hypot(w, h);
    for (let y = -r, row = 0; y <= r + gy; y += gy, row++) for (let x = -r - gx; x <= r + gx; x += gx) stamp(x + (row % 2) * gx / 2, y);
    at = { x: px, y: py };
  } else if (where === 'custom') {
    at = { x: px, y: py };
    stamp(px, py);
  } else {
    const [v, hz] = where.split('-');
    at = { x: hz === 'left' ? pad + bw / 2 : hz === 'right' ? w - pad - bw / 2 : w / 2, y: v === 'top' ? pad + bh / 2 : v === 'bottom' ? h - pad - bh / 2 : h / 2 };
    stamp(at.x, at.y);
  }
  ctx.restore();
  // Where the middle of the watermark landed, for dragging it from there.
  return { x: at.x / w, y: at.y / h, bw: where === 'tile' ? 0 : bw / w, bh: where === 'tile' ? 0 : bh / h };
}
