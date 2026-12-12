// Fits an image centered inside a square canvas, for icons that must be square.
export function squareCanvas(img, size, background) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d'), w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, s = size / Math.max(w, h);
  if (background) { ctx.fillStyle = background; ctx.fillRect(0, 0, size, size); }
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, (size - w * s) / 2, (size - h * s) / 2, w * s, h * s);
  return c;
}
