// Draws one size of a Magic resize design: the photo filling the frame around its focus point (or shown whole over a blurred copy), then the headline inside that size's safe margins.
import { newCanvas } from './newCanvas.js';
import { softBackdrop } from './softBackdrop.js';
import { drawHeadline } from './drawHeadline.js';

// scale draws a smaller copy for previews; focus is where the subject sits, as fractions of the photo.
export function drawDesign(img, size, o, focus, scale = 1) {
  const W = Math.round(size.w * scale), H = Math.round(size.h * scale), c = newCanvas(W, H), ctx = c.getContext('2d');
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  ctx.imageSmoothingQuality = 'high';
  if (o.fit === 'whole') {
    if (o.bg === 'blur') softBackdrop(ctx, img, W, H); else { ctx.fillStyle = o.bgColor; ctx.fillRect(0, 0, W, H); }
    const s = Math.min(W / iw, H / ih) * (o.zoom || 1), dw = iw * s, dh = ih * s;
    ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
  } else {
    const s = Math.max(W / iw, H / ih) * (o.zoom || 1), vw = W / s, vh = H / s;
    const sx = Math.min(iw - vw, Math.max(0, focus.x * iw - vw / 2)), sy = Math.min(ih - vh, Math.max(0, focus.y * ih - vh / 2));
    ctx.drawImage(img, sx, sy, vw, vh, 0, 0, W, H);
  }
  c.textBox = drawHeadline(ctx, W, H, o, size.safe); // where the text landed, for dragging it
  return c;
}
