// Draws a picture so it fills a frame, cropping the overflow around a focus point (fractions of the picture), like CSS background-size: cover.
export function drawCover(ctx, img, W, H, focus = { x: 0.5, y: 0.5 }) {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, s = Math.max(W / iw, H / ih), vw = W / s, vh = H / s;
  const sx = Math.min(iw - vw, Math.max(0, focus.x * iw - vw / 2)), sy = Math.min(ih - vh, Math.max(0, focus.y * ih - vh / 2));
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, vw, vh, 0, 0, W, H);
}
