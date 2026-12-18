// Works out where each photo goes in a collage, as rectangles in pixels, so the preview, the drag to move a crop, and the saved file all agree.
// layout: grid (even rows), big (one large photo, the rest beside or under it), row (side by side), column (one above the other).
export function collageCells(n, layout, W, H, gap) {
  const cells = [];
  const split = (x, y, w, h, count, across) => {
    const size = ((across ? w : h) - gap * (count - 1)) / count;
    for (let i = 0; i < count; i++) cells.push(across ? { x: x + i * (size + gap), y, w: size, h } : { x, y: y + i * (size + gap), w, h: size });
  };
  const m = gap; // the gap also runs around the outside, like a mat
  const X = m, Y = m, IW = W - m * 2, IH = H - m * 2;
  if (n <= 1) { cells.push({ x: X, y: Y, w: IW, h: IH }); return cells; }
  if (layout === 'row') { split(X, Y, IW, IH, n, true); return cells; }
  if (layout === 'column') { split(X, Y, IW, IH, n, false); return cells; }
  const wide = IW >= IH;
  if (layout === 'big') {
    // The first photo takes about two thirds; the others share the rest, beside it on wide shapes and under it on tall ones.
    const rest = n - 1, share = rest === 1 ? 0.5 : 0.64;
    if (wide) {
      const bw = (IW - gap) * share;
      cells.push({ x: X, y: Y, w: bw, h: IH });
      split(X + bw + gap, Y, IW - bw - gap, IH, rest, false);
    } else {
      const bh = (IH - gap) * share;
      cells.push({ x: X, y: Y, w: IW, h: bh });
      split(X, Y + bh + gap, IW, IH - bh - gap, rest, true);
    }
    return cells;
  }
  // Grid: as square as the shape allows; a short last row spreads its photos across the full width.
  let cols = Math.max(1, Math.round(Math.sqrt(n * IW / IH)));
  cols = Math.min(cols, n);
  const rows = Math.ceil(n / cols), rh = (IH - gap * (rows - 1)) / rows;
  for (let r = 0; r < rows; r++) {
    const inRow = Math.min(cols, n - r * cols);
    split(X, Y + r * (rh + gap), IW, rh, inRow, true);
  }
  return cells;
}
