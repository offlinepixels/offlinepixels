// Why: lays out a before and an after picture as one image (side by side, one above the other, or split by a line), with labels; the after is fitted to the before's shape, so pictures of different sizes still line up.
import { drawCover } from './drawCover.js';

// layout: side, stack, or split. at: where the split line sits (0 to 1). width: the whole image's width in pixels.
export function drawBeforeAfter(canvas, before, after, { layout = 'side', at = 0.5, width = 1600, gap = 0, background = '#ffffff', labels = true, beforeText = 'Before', afterText = 'After', labelAt = 'top', line = '#ffffff' } = {}) {
  const bw = before.naturalWidth || before.width, bh = before.naturalHeight || before.height;
  const panelW = layout === 'side' ? Math.round((width - gap) / 2) : width, panelH = Math.round(panelW * bh / bw);
  const W = layout === 'side' ? panelW * 2 + gap : panelW, H = layout === 'stack' ? panelH * 2 + gap : panelH;
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = background; ctx.fillRect(0, 0, W, H);
  const panel = (img, x, y, clip) => {
    ctx.save(); ctx.translate(x, y);
    if (clip) { ctx.beginPath(); ctx.rect(clip[0], 0, clip[1], panelH); ctx.clip(); }
    drawCover(ctx, img, panelW, panelH); ctx.restore();
  };
  // A rounded dark tag with white text, sized to the picture, in a corner of its panel.
  const tag = (text, x, y, right) => {
    if (!labels || !text) return;
    const fs = Math.max(14, Math.round(Math.min(panelW, panelH) * 0.055)), pad = fs * 0.55, m = fs * 0.8;
    ctx.font = `700 ${fs}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
    const tw = ctx.measureText(text).width, w = tw + pad * 2, h = fs + pad * 1.4;
    const tx = right ? x + panelW - m - w : x + m, ty = labelAt === 'bottom' ? y + panelH - m - h : y + m;
    ctx.fillStyle = 'rgba(14,14,17,0.72)'; ctx.beginPath(); ctx.roundRect(tx, ty, w, h, h / 2); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.textBaseline = 'middle'; ctx.fillText(text, tx + pad, ty + h / 2 + fs * 0.04);
  };
  if (layout === 'side') { panel(before, 0, 0); panel(after, panelW + gap, 0); tag(beforeText, 0, 0); tag(afterText, panelW + gap, 0); }
  else if (layout === 'stack') { panel(before, 0, 0); panel(after, 0, panelH + gap); tag(beforeText, 0, 0); tag(afterText, 0, panelH + gap); }
  else {
    const x = Math.round(W * at);
    panel(before, 0, 0); panel(after, 0, 0, [x, W - x]);
    // The line, with a round handle in the middle like a slider.
    const lw = Math.max(2, Math.round(W / 300)), r = Math.max(10, Math.round(Math.min(W, H) * 0.035));
    ctx.fillStyle = line; ctx.fillRect(x - lw / 2, 0, lw, H);
    ctx.beginPath(); ctx.arc(x, H / 2, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(14,14,17,0.75)';
    for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x + d * r * 0.25, H / 2 - r * 0.38); ctx.lineTo(x + d * r * 0.62, H / 2); ctx.lineTo(x + d * r * 0.25, H / 2 + r * 0.38); ctx.fill(); }
    tag(beforeText, 0, 0); tag(afterText, 0, 0, true);
  }
  return canvas;
}
