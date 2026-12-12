// Makes a canvas of a given size, optionally drawing an image, bitmap, or video frame into it.
export function newCanvas(w, h, source) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  if (source) { const ctx = c.getContext('2d'); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(source, 0, 0, c.width, c.height); }
  return c;
}
