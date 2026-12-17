// Fills a sheet of photo paper with as many copies of one photo as fit, in rows, with light cut lines along every photo edge; sizes are in millimeters and the sheet is drawn at dpi. Returns the canvas and the number of copies.
export function drawPrintSheet(photo, pw, ph, paperW, paperH, dpi = 300) {
  // Try roomy margins first, then tighter ones and the paper both ways round; keep whichever fits the most copies (a 4 x 6 sheet holds six 2 x 2 photos only edge to edge).
  const fit = (W, H, margin, gap) => ({ W, H, gap, cols: Math.max(0, Math.floor((W - 2 * margin + gap) / (pw + gap) + 1e-9)), rows: Math.max(0, Math.floor((H - 2 * margin + gap) / (ph + gap) + 1e-9)) });
  const short = Math.min(paperW, paperH), long = Math.max(paperW, paperH);
  let f = null;
  for (const [margin, gap] of [[4, 2], [1.5, 1], [0, 0]]) for (const g of [fit(short, long, margin, gap), fit(long, short, margin, gap)]) if (!f || g.cols * g.rows > f.cols * f.rows) f = g;
  const { W, H, gap } = f;
  const px = mm => Math.round(mm / 25.4 * dpi);
  const c = document.createElement('canvas'); c.width = px(W); c.height = px(H);
  const ctx = c.getContext('2d'); ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  const n = f.cols * f.rows;
  if (!n) return { canvas: c, count: 0 };
  const x0 = (W - (f.cols * pw + (f.cols - 1) * gap)) / 2, y0 = (H - (f.rows * ph + (f.rows - 1) * gap)) / 2;
  // Cut lines along every photo edge, across the whole sheet. With a gap they go under the photos and show only between them; edge to edge they go on top.
  const lines = () => {
    ctx.strokeStyle = '#b8b8b8'; ctx.lineWidth = Math.max(1, dpi / 200);
    ctx.beginPath();
    for (let i = 0; i < f.cols; i++) for (const x of [x0 + i * (pw + gap), x0 + i * (pw + gap) + pw]) { ctx.moveTo(px(x), 0); ctx.lineTo(px(x), c.height); }
    for (let j = 0; j < f.rows; j++) for (const y of [y0 + j * (ph + gap), y0 + j * (ph + gap) + ph]) { ctx.moveTo(0, px(y)); ctx.lineTo(c.width, px(y)); }
    ctx.stroke();
  };
  if (gap) lines();
  for (let j = 0; j < f.rows; j++) for (let i = 0; i < f.cols; i++) {
    const x = px(x0 + i * (pw + gap)), y = px(y0 + j * (ph + gap));
    ctx.drawImage(photo, x, y, px(x0 + i * (pw + gap) + pw) - x, px(y0 + j * (ph + gap) + ph) - y);
  }
  if (!gap) lines();
  return { canvas: c, count: n };
}
