// Why: fits a whole photo into a fixed shape (square, 4:5, story, wide) without cutting anything off, on a blurred copy of itself, a color, or see-through, so apps that crop to a shape show all of it.
import { softBackdrop } from './softBackdrop.js';
import { averageColor } from './averageColor.js';

// ratio: [w, h]; long: the longer side in pixels; space: empty border around the photo as a share of the frame (0 to 0.25).
export function drawNoCrop(canvas, img, { ratio = [1, 1], long = 1080, background = 'blur', color = '#ffffff', space = 0 } = {}) {
  const [rw, rh] = ratio, W = Math.round(rw >= rh ? long : long * rw / rh), H = Math.round(rh >= rw ? long : long * rh / rw);
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  if (background === 'blur') softBackdrop(ctx, img, W, H);
  else if (background !== 'clear') { ctx.fillStyle = background === 'photo' ? averageColor(img) : color; ctx.fillRect(0, 0, W, H); }
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const pad = Math.min(W, H) * space, s = Math.min((W - pad * 2) / iw, (H - pad * 2) / ih);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, (W - iw * s) / 2, (H - ih * s) / 2, iw * s, ih * s);
  return canvas;
}
