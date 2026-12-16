// Paints the colors for the border around a rounded image: one color, a two color gradient, or each corner its own color (sharp quarters, or blended smoothly around the ring).
// spec: { fill: 'solid' | 'gradient' | 'corners', color, color2, dir (down, right, diag, diag2, radial), corner colors ctl, ctr, cbr, cbl, blend }
export function roundBorderFill(W, H, spec) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  if (spec.fill === 'corners' && spec.blend) {
    // A sweep around the middle that is each corner's own color right at that corner.
    const at = (x, y) => Math.atan2(y - H / 2, x - W / 2), start = at(0, 0);
    const turn = a => ((a - start) / (Math.PI * 2) + 1) % 1;
    const g = ctx.createConicGradient(start, W / 2, H / 2);
    g.addColorStop(0, spec.ctl); g.addColorStop(turn(at(W, 0)), spec.ctr); g.addColorStop(turn(at(W, H)), spec.cbr); g.addColorStop(turn(at(0, H)), spec.cbl); g.addColorStop(1, spec.ctl);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  } else if (spec.fill === 'corners') {
    [[spec.ctl, 0, 0], [spec.ctr, 1, 0], [spec.cbr, 1, 1], [spec.cbl, 0, 1]].forEach(([col, x, y]) => { ctx.fillStyle = col; ctx.fillRect(x * W / 2, y * H / 2, W / 2 + 1, H / 2 + 1); });
  } else if (spec.fill === 'gradient') {
    const ends = { down: [W / 2, 0, W / 2, H], right: [0, H / 2, W, H / 2], diag: [0, 0, W, H], diag2: [0, H, W, 0] }[spec.dir];
    const g = ends ? ctx.createLinearGradient(...ends) : ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.hypot(W, H) / 2);
    g.addColorStop(0, spec.color); g.addColorStop(1, spec.color2);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  } else { ctx.fillStyle = spec.color; ctx.fillRect(0, 0, W, H); }
  return c;
}
