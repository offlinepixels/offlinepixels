// Draws an image onto a larger canvas with a border around it: one color, a gradient, or each side its own width and color (sides meet at diagonal corners, like a frame), in a style (solid, double, dashed, dotted, wavy, scalloped). A scale below 1 makes a small copy for previews.
// spec: { top, right, bottom, left } widths in pixels, fill: 'solid' | 'gradient' | 'sides', color, color2, dir, side colors ctop, cright, cbottom, cleft (blend: true flows them into each other), style, and for styles with gaps: gap (a color) and gapClear (see-through).
import { borderStyleMask } from './borderStyleMask.js';

export function borderCanvas(img, spec, scale = 1) {
  const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
  const t = spec.top * scale, r = spec.right * scale, b = spec.bottom * scale, l = spec.left * scale;
  const c = document.createElement('canvas');
  const W = c.width = Math.max(1, Math.round(w * scale + l + r)), H = c.height = Math.max(1, Math.round(h * scale + t + b));
  const lined = spec.style && spec.style !== 'solid';
  // With a style, the colors are painted on their own layer, cut to the style's shape, and laid over the gap color.
  const ink = lined ? document.createElement('canvas') : c;
  if (lined) { ink.width = W; ink.height = H; }
  const ctx = ink.getContext('2d');
  if (spec.fill === 'sides' && spec.blend) {
    // The side colors flow into each other around the picture: a sweep that is each side's color at the middle of that side.
    const g = ctx.createConicGradient(-Math.PI / 2, W / 2, H / 2);
    [spec.ctop, spec.cright, spec.cbottom, spec.cleft, spec.ctop].forEach((col, i) => g.addColorStop(i / 4, col));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  } else if (spec.fill === 'sides') {
    // Four trapezoids that meet on the diagonals from each outer corner to the matching corner of the picture.
    const side = (color, pts) => { ctx.fillStyle = color; ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fill(); };
    side(spec.ctop, [[0, 0], [W, 0], [W - r, t], [l, t]]);
    side(spec.cright, [[W, 0], [W, H], [W - r, H - b], [W - r, t]]);
    side(spec.cbottom, [[W, H], [0, H], [l, H - b], [W - r, H - b]]);
    side(spec.cleft, [[0, H], [0, 0], [l, t], [l, H - b]]);
  } else if (spec.fill === 'gradient') {
    const ends = { down: [W / 2, 0, W / 2, H], right: [0, H / 2, W, H / 2], diag: [0, 0, W, H], diag2: [0, H, W, 0] }[spec.dir];
    const g = ends ? ctx.createLinearGradient(...ends) : ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.hypot(W, H) / 2);
    g.addColorStop(0, spec.color); g.addColorStop(1, spec.color2);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  } else {
    ctx.fillStyle = spec.color; ctx.fillRect(0, 0, W, H);
  }
  const out = c.getContext('2d');
  if (lined) {
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(borderStyleMask(W, H, t, r, b, l, spec.style), 0, 0);
    if (!spec.gapClear) { out.fillStyle = spec.gap || '#ffffff'; out.fillRect(0, 0, W, H); }
    out.drawImage(ink, 0, 0);
  }
  out.imageSmoothingQuality = 'high';
  out.drawImage(img, l, t, w * scale, h * scale);
  return c;
}
