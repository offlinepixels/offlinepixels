// Paints a photo, heavily blurred and a little darker, over a whole frame: the background behind a photo shown whole, so nothing is cut off and there are no plain bars.
// Uses the canvas blur filter where the browser has it; elsewhere the photo is shrunk and grown back in small steps, which blurs it almost as smoothly.
import { newCanvas } from './newCanvas.js';

export function softBackdrop(ctx, img, W, H) {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, s = Math.max(W / iw, H / ih);
  const vw = W / s, vh = H / s, k = 32 / Math.max(W, H);
  let c = newCanvas(Math.max(2, W * k), Math.max(2, H * k));
  c.getContext('2d').drawImage(img, (iw - vw) / 2, (ih - vh) / 2, vw, vh, 0, 0, c.width, c.height);
  while (c.width * 2 < W / 3) c = newCanvas(c.width * 2, c.height * 2, c);
  ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  const can = 'filter' in CanvasRenderingContext2D.prototype, bleed = can ? Math.max(W, H) / 20 : 0; // a blur fades at the edges, so draw a little past them
  if (can) ctx.filter = `blur(${Math.round(Math.max(W, H) / 60)}px)`;
  ctx.drawImage(c, -bleed, -bleed, W + bleed * 2, H + bleed * 2);
  if (can) ctx.filter = 'none';
  ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(0, 0, W, H);
  ctx.restore();
}
