// Guesses where the main subject of a photo is (as fractions of width and height), so crops to other shapes keep it in frame.
// No AI: the busiest, most colorful area wins, with a pull toward the middle where people usually put the subject.
import { newCanvas } from './newCanvas.js';

export function guessFocus(img) {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const k = 64 / Math.max(iw, ih), W = Math.max(3, Math.round(iw * k)), H = Math.max(3, Math.round(ih * k));
  const d = newCanvas(W, H, img).getContext('2d').getImageData(0, 0, W, H).data;
  const lum = new Float32Array(W * H), sat = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) {
    const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    lum[i] = 0.3 * r + 0.59 * g + 0.11 * b; sat[i] = mx - mn;
  }
  let sw = 0, sx = 0, sy = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x;
    const edge = Math.abs(lum[i + 1] - lum[i - 1]) + Math.abs(lum[i + W] - lum[i - W]);
    const dx = x / W - 0.5, dy = y / H - 0.45;
    const w = (edge + sat[i] * 0.35) ** 2 * Math.exp(-(dx * dx + dy * dy) / 0.12);
    sw += w; sx += w * (x + 0.5); sy += w * (y + 0.5);
  }
  return sw ? { x: sx / sw / W, y: sy / sw / H } : { x: 0.5, y: 0.45 };
}
