// Tells which part of the crop box a point is on (a corner, an edge, or inside), so each part can be dragged on its own.
export function cropHandleAt(r, p, tol) {
  const near = (a, b) => Math.abs(a - b) <= tol;
  const inX = p.x >= r.x - tol && p.x <= r.x + r.w + tol, inY = p.y >= r.y - tol && p.y <= r.y + r.h + tol;
  if (!inX || !inY) return null;
  const v = near(p.y, r.y) ? 'n' : near(p.y, r.y + r.h) ? 's' : '';
  const h = near(p.x, r.x) ? 'w' : near(p.x, r.x + r.w) ? 'e' : '';
  return v + h || 'move';
}
