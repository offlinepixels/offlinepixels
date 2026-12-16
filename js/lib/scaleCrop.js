// Carries a crop box from one image to another of a different size: same place and share of the picture, same shape if a ratio is set.
export function scaleCrop(r, W0, H0, W, H, ratio) {
  let w = r.w / W0 * W, h = r.h / H0 * H;
  if (ratio) {
    h = w / ratio;
    if (h > H) { h = H; w = h * ratio; }
    if (w > W) { w = W; h = w / ratio; }
  }
  const cx = (r.x + r.w / 2) / W0 * W, cy = (r.y + r.h / 2) / H0 * H;
  const x = Math.min(W - w, Math.max(0, cx - w / 2)), y = Math.min(H - h, Math.max(0, cy - h / 2));
  return { x: Math.round(x), y: Math.round(y), w: Math.max(1, Math.round(w)), h: Math.max(1, Math.round(h)) };
}
