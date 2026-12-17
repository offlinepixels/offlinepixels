// Saves a picture as a JPG whose file size lands inside a KB range, as upload forms ask: the best quality under the maximum; when the size in pixels is free it shrinks the picture rather than drop the quality far; below the minimum it uses top quality, then pads the file.
// make(scale) returns the canvas at that scale of its starting size. Returns { blob, canvas, quality, padded, fits }.
import { padJpeg } from './padJpeg.js';

export async function fitJpegRange(make, { min = 0, max = 0, free = false } = {}) {
  const lo = min ? min * 1024 + 300 : 0, hi = max ? max * 1024 - 300 : Infinity;
  const enc = (c, q) => new Promise((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('This browser could not save the picture.'))), 'image/jpeg', q));
  let scale = 1;
  for (let round = 0; round < 14; round++) {
    const canvas = make(scale);
    let blob = await enc(canvas, 0.92), quality = 0.92;
    if (blob.size > hi) {
      // Too big: find the best quality that fits.
      let a = 0.3, b = 0.92, good = null;
      for (let i = 0; i < 7; i++) { const q = (a + b) / 2, t = await enc(canvas, q); if (t.size <= hi) { good = { blob: t, quality: q }; a = q; } else b = q; }
      if (!good) {
        if (free && canvas.width > 40) { scale *= 0.8; continue; }
        const t = await enc(canvas, 0.3);
        return { blob: t, canvas, quality: 0.3, padded: false, fits: false };
      }
      // When the size in pixels is free, a smaller picture at good quality looks better than a big one at low quality.
      if (free && good.quality < 0.72 && canvas.width > 300 && canvas.height > 300) { scale *= 0.8; continue; }
      ({ blob, quality } = good);
    }
    if (blob.size < lo) {
      const top = await enc(canvas, 1);
      if (top.size <= hi && top.size > blob.size) { blob = top; quality = 1; }
      if (blob.size < lo) return { blob: await padJpeg(blob, Math.min(lo, hi)), canvas, quality, padded: true, fits: true };
    }
    return { blob, canvas, quality, padded: false, fits: true };
  }
  throw new Error('Could not reach that file size.');
}
