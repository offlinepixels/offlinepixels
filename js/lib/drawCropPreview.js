// Draws the crop preview: the image dimmed, with the selected rectangle shown at full brightness.
export function drawCropPreview(cv, img, r) {
  const ctx = cv.getContext('2d'), s = cv.width / img.naturalWidth;
  ctx.drawImage(img, 0, 0, cv.width, cv.height);
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(0, 0, cv.width, cv.height);
  if (r.w < 1 || r.h < 1) return;
  ctx.drawImage(img, r.x, r.y, r.w, r.h, r.x * s, r.y * s, r.w * s, r.h * s);
  ctx.strokeStyle = '#fff'; ctx.strokeRect(r.x * s + 0.5, r.y * s + 0.5, r.w * s - 1, r.h * s - 1);
}
