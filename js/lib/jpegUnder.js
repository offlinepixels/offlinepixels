// Saves a canvas as a JPG no bigger than maxBytes, at the best quality that fits (online forms often set a size limit). Returns { blob, quality, fits }; fits is false when even low quality is too big.
export async function jpegUnder(canvas, maxBytes, best = 0.92) {
  const enc = q => new Promise((res, rej) => canvas.toBlob(b => (b ? res(b) : rej(new Error('This browser could not save the picture.'))), 'image/jpeg', q));
  let blob = await enc(best);
  if (!maxBytes || blob.size <= maxBytes) return { blob, quality: best, fits: true };
  let lo = 0.3, hi = best, good = null;
  for (let i = 0; i < 7; i++) {
    const q = (lo + hi) / 2, b = await enc(q);
    if (b.size <= maxBytes) { good = { blob: b, quality: q }; lo = q; } else hi = q;
  }
  if (good) return { ...good, fits: true };
  blob = await enc(0.3);
  return { blob, quality: 0.3, fits: blob.size <= maxBytes };
}
