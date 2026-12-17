// Draws the photo as framed by the person: view { x, y } is the photo point at the frame's center, span how many photo pixels the frame's height covers, and turn the straightening angle in degrees. Anything outside the photo is white.
export function drawPassport(img, view, w, h) {
  const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h);
  const ctx = c.getContext('2d'); ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  ctx.translate(c.width / 2, c.height / 2); ctx.rotate(view.turn * Math.PI / 180);
  const k = c.height / view.span; ctx.scale(k, k);
  ctx.drawImage(img, -view.x, -view.y);
  return c;
}
