// Draws the crop preview: the image dimmed, the area kept (a rectangle, or a circle or oval inside it) at full brightness, thirds lines, and grab handles on the box's corners and edges.
export function drawCropPreview(cv, img, r, hs = 10, shape = 'rect') {
  const ctx = cv.getContext('2d'), s = cv.width / img.naturalWidth;
  ctx.drawImage(img, 0, 0, cv.width, cv.height);
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 0, cv.width, cv.height);
  if (r.w < 1 || r.h < 1) return;
  const x = r.x * s, y = r.y * s, w = r.w * s, h = r.h * s;
  const round = shape !== 'rect';
  ctx.save();
  if (round) { ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); ctx.clip(); }
  ctx.drawImage(img, r.x, r.y, r.w, r.h, x, y, w, h);
  ctx.restore();
  ctx.lineWidth = Math.max(1, hs / 10);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath();
  for (const f of [1 / 3, 2 / 3]) { ctx.moveTo(x + w * f, y); ctx.lineTo(x + w * f, y + h); ctx.moveTo(x, y + h * f); ctx.lineTo(x + w, y + h * f); }
  ctx.stroke();
  if (round) {
    ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([hs * 0.6, hs * 0.6]); ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.strokeRect(x, y, w, h); ctx.setLineDash([]);
  } else { ctx.strokeStyle = '#fff'; ctx.strokeRect(x, y, w, h); }
  // Corner brackets and edge bars, drawn white over a dark edge so they show on any photo.
  const t = hs * 0.4, L = Math.min(hs * 2.2, w / 2, h / 2);
  const bars = [[x, y, L, t], [x, y, t, L], [x + w - L, y, L, t], [x + w - t, y, t, L], [x, y + h - t, L, t], [x, y + h - L, t, L], [x + w - L, y + h - t, L, t], [x + w - t, y + h - L, t, L]];
  if (w > L * 3) bars.push([x + w / 2 - L / 2, y, L, t], [x + w / 2 - L / 2, y + h - t, L, t]);
  if (h > L * 3) bars.push([x, y + h / 2 - L / 2, t, L], [x + w - t, y + h / 2 - L / 2, t, L]);
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  for (const [a, b, c, d] of bars) ctx.fillRect(a - 1, b - 1, c + 2, d + 2);
  ctx.fillStyle = '#fff';
  for (const [a, b, c, d] of bars) ctx.fillRect(a, b, c, d);
}
