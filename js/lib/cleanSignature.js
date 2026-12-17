// Makes a photographed or scanned signature look like ink on clean white paper: the paper turns pure white even where it is shadowed or tinted, the ink darker, and (when asked) the empty space around the signature is cut off.
import { newCanvas } from './newCanvas.js';

export function cleanSignature(img, { trim = true } = {}) {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, k = Math.min(1, 2400 / Math.max(iw, ih));
  const c = newCanvas(iw * k, ih * k, img), W = c.width, H = c.height, ctx = c.getContext('2d', { willReadFrequently: true });
  // The paper's own brightness, area by area: the photo shrunk until thin ink strokes vanish, then stretched back.
  const bw = Math.max(2, Math.round(W / 40)), bh = Math.max(2, Math.round(H / 40));
  const bg = newCanvas(W, H, newCanvas(bw, bh, c)).getContext('2d').getImageData(0, 0, W, H).data;
  const id = ctx.getImageData(0, 0, W, H), d = id.data, n = W * H;
  // Each pixel divided by the paper around it: paper becomes 1 (white), ink stays well below.
  const ratio = new Float32Array(n * 3), hist = new Uint32Array(101);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let j = 0; j < 3; j++) { const r = Math.min(1.2, d[i * 4 + j] / Math.max(1, bg[i * 4 + j])); ratio[i * 3 + j] = r; sum += r; }
    hist[Math.min(100, Math.round(sum / 3 * 100 / 1.2))]++;
  }
  let s = 0, inkAt = 0;
  for (let v = 0; v <= 100; v++) { s += hist[v]; if (s >= n * 0.005) { inkAt = v * 1.2 / 100; break; } }
  const ink = Math.min(inkAt, 0.6), white = 0.86;
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let i = 0; i < n; i++) {
    // How much ink is here, from its brightness; the ink keeps its own color (blue stays blue), only darker.
    const L = (ratio[i * 3] + ratio[i * 3 + 1] + ratio[i * 3 + 2]) / 3, a = Math.max(0, Math.min(1, (white - L) / (white - ink)));
    for (let j = 0; j < 3; j++) d[i * 4 + j] = Math.round(255 + a * (Math.min(1, ratio[i * 3 + j]) * 255 * 0.55 - 255));
    d[i * 4 + 3] = 255;
    if (a > 0.2) { const x = i % W, y = (i - x) / W; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  ctx.putImageData(id, 0, 0);
  if (!trim || x1 < 0) return c;
  const pad = Math.round(Math.max(x1 - x0, y1 - y0) * 0.06) + 4;
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(W - 1, x1 + pad); y1 = Math.min(H - 1, y1 + pad);
  const out = newCanvas(x1 - x0 + 1, y1 - y0 + 1);
  out.getContext('2d').drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}
