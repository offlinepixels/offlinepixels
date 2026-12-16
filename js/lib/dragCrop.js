// Moves one corner, one edge, or the whole crop box by a drag, keeping the opposite side still and the aspect ratio if one is set.
export function dragCrop(r, part, dx, dy, ratio, W, H) {
  if (part === 'move') {
    return { ...r, x: Math.min(W - r.w, Math.max(0, r.x + dx)), y: Math.min(H - r.h, Math.max(0, r.y + dy)) };
  }
  const lim = (v, hi) => Math.min(hi, Math.max(0, v));
  let l = r.x, t = r.y, rt = r.x + r.w, b = r.y + r.h;
  if (part.includes('w')) l = lim(l + dx, W);
  if (part.includes('e')) rt = lim(rt + dx, W);
  if (part.includes('n')) t = lim(t + dy, H);
  if (part.includes('s')) b = lim(b + dy, H);
  if (ratio) {
    // Set the free side from the dragged one; if the image edge stops it, shrink the dragged side to match.
    if (part === 'n' || part === 's') {
      rt = lim(l + Math.abs(b - t) * ratio, W);
      const h = (rt - l) / ratio;
      if (part === 'n') t = b - h; else b = t + h;
    } else {
      if (part.includes('n')) t = lim(b - Math.abs(rt - l) / ratio, H); else b = lim(t + Math.abs(rt - l) / ratio, H);
      const w = Math.abs(b - t) * ratio;
      if (part.includes('w')) l = rt - w; else rt = l + w;
    }
  }
  return { x: Math.min(l, rt), y: Math.min(t, b), w: Math.max(1, Math.abs(rt - l)), h: Math.max(1, Math.abs(b - t)) };
}
