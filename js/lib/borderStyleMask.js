// Draws the shape of a border style (double, dashed, dotted, wavy, scalloped) in black on a canvas, side by side, each side kept inside its own corner-to-corner wedge so the corners meet cleanly.
export function borderStyleMask(W, H, t, r, b, l, style) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d'); ctx.fillStyle = ctx.strokeStyle = '#000';
  // A ring between two insets, given as shares (0 outer edge, 1 inner edge) of each side's width.
  const ring = (a, z) => {
    ctx.beginPath();
    ctx.rect(l * a, t * a, W - (l + r) * a, H - (t + b) * a);
    ctx.rect(l * z, t * z, W - (l + r) * z, H - (t + b) * z);
    ctx.fill('evenodd');
  };
  if (style === 'double') { ring(0, 1 / 3); ring(2 / 3, 1); return c; }
  // Each side: its wedge (to clip to), the line along its middle, its width, and which way is inward.
  const sides = [
    { s: t, wedge: [[0, 0], [W, 0], [W - r, t], [l, t]], from: [0, t / 2], to: [W, t / 2], n: [0, 1] },
    { s: r, wedge: [[W, 0], [W, H], [W - r, H - b], [W - r, t]], from: [W - r / 2, 0], to: [W - r / 2, H], n: [-1, 0] },
    { s: b, wedge: [[W, H], [0, H], [l, H - b], [W - r, H - b]], from: [W, H - b / 2], to: [0, H - b / 2], n: [0, -1] },
    { s: l, wedge: [[0, H], [0, 0], [l, t], [l, H - b]], from: [l / 2, H], to: [l / 2, 0], n: [1, 0] },
  ];
  for (const { s, wedge, from, to, n } of sides) {
    if (s < 1) continue;
    ctx.save();
    ctx.beginPath(); wedge.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.clip();
    const len = Math.hypot(to[0] - from[0], to[1] - from[1]), ux = (to[0] - from[0]) / len, uy = (to[1] - from[1]) / len;
    const at = (d, off = 0) => [from[0] + ux * d + n[0] * off, from[1] + uy * d + n[1] * off];
    if (style === 'dashed') {
      ctx.lineWidth = s; ctx.setLineDash([s * 2, s]); ctx.lineDashOffset = -s / 2;
      ctx.beginPath(); ctx.moveTo(...from); ctx.lineTo(...to); ctx.stroke();
    } else if (style === 'dotted') {
      const step = s * 1.8, count = Math.max(1, Math.round(len / step)), gap = len / count;
      for (let i = 0; i < count; i++) { ctx.beginPath(); ctx.arc(...at(gap * (i + 0.5)), s * 0.42, 0, 7); ctx.fill(); }
    } else if (style === 'wavy') {
      const wave = s * 2.4, amp = s * 0.28;
      ctx.lineWidth = s * 0.34; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let d = -s; d <= len + s; d += Math.max(1, s / 10)) { const p = at(d, Math.sin(d / wave * Math.PI * 2) * amp); d === -s ? ctx.moveTo(...p) : ctx.lineTo(...p); }
      ctx.stroke();
    } else if (style === 'scallop') {
      // The inner half is solid; round bumps along the middle make the outer edge curved.
      ctx.beginPath(); const [a1, a2, a3, a4] = [at(-s, 0), at(len + s, 0), at(len + s, s / 2), at(-s, s / 2)];
      ctx.moveTo(...a1); ctx.lineTo(...a2); ctx.lineTo(...a3); ctx.lineTo(...a4); ctx.closePath(); ctx.fill();
      const count = Math.max(1, Math.round(len / s)), gap = len / count;
      for (let i = 0; i < count; i++) { ctx.beginPath(); ctx.arc(...at(gap * (i + 0.5)), gap / 2, 0, 7); ctx.fill(); }
    }
    ctx.restore();
  }
  return c;
}
