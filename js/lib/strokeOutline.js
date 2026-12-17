// Turns one pen stroke (points { x, y, w } with w the line width there) into the outline of a filled shape with round ends, as an SVG path. The same path draws on a canvas (Path2D) and goes into the SVG file, so both look the same and the line can thicken and thin like ink.
export function strokeOutline(pts, k = 1, ox = 0, oy = 0) {
  const P = pts.map(p => ({ x: (p.x - ox) * k, y: (p.y - oy) * k, r: p.w * k / 2 }));
  const f = v => Math.round(v * 10) / 10;
  if (P.length === 1 || P.every(p => Math.hypot(p.x - P[0].x, p.y - P[0].y) < 0.5)) {
    const { x, y, r } = P[0];
    return `M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0Z`;
  }
  const left = [], right = [], n = P.length;
  const norm = i => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l]; };
  for (let i = 0; i < n; i++) { const [nx, ny] = norm(i), p = P[i]; left.push([p.x + nx * p.r, p.y + ny * p.r]); right.push([p.x - nx * p.r, p.y - ny * p.r]); }
  // Round ends: half circles from one side to the other, around the end of the line.
  const cap = (p, [nx, ny]) => { const out = [], a0 = Math.atan2(ny, nx); for (let j = 1; j < 6; j++) { const a = a0 - j * Math.PI / 6; out.push([p.x + Math.cos(a) * p.r, p.y + Math.sin(a) * p.r]); } return out; };
  const [ex, ey] = norm(n - 1), [sx, sy] = norm(0);
  const ring = [...left, ...cap(P[n - 1], [ex, ey]), ...right.reverse(), ...cap(P[0], [-sx, -sy])];
  // Smooth curves through the midpoints, so the outline has no corners.
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  let m = mid(ring[ring.length - 1], ring[0]), d = `M${f(m[0])} ${f(m[1])}`;
  for (let i = 0; i < ring.length; i++) { const p = ring[i], q = mid(p, ring[(i + 1) % ring.length]); d += `Q${f(p[0])} ${f(p[1])} ${f(q[0])} ${f(q[1])}`; }
  return d + 'Z';
}
