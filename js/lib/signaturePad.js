// A small drawing pad for a handwritten signature: strokes thin out where the hand moves fast (or follow pen pressure), and come back as a see-through canvas cut tight around the ink.
import { strokeOutline } from './strokeOutline.js';
import { newCanvas } from './newCanvas.js';

// canvas: the pad. color(): the ink color now. onChange(): after each stroke, undo, or clear.
export function signaturePad(canvas, { color = () => '#111111', pen = 7, onChange = () => {} } = {}) {
  const PW = canvas.width, PH = canvas.height;
  let strokes = [], live = null;
  const at = e => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * PW, y: (e.clientY - r.top) / r.height * PH, t: e.timeStamp, p: e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 0 }; };
  function add(raw) {
    const last = live.pts[live.pts.length - 1];
    if (last && Math.hypot(raw.x - last.x, raw.y - last.y) < 1.5) return;
    const x = last ? last.x * 0.35 + raw.x * 0.65 : raw.x, y = last ? last.y * 0.35 + raw.y * 0.65 : raw.y;
    const speed = last ? Math.hypot(x - last.x, y - last.y) / Math.max(1, raw.t - live.t) : 0;
    const goal = raw.p ? 0.4 + raw.p * 1.2 : Math.min(1.35, Math.max(0.45, 1.35 - speed * 0.22));
    live.pts.push({ x, y, w: last ? last.w * 0.7 + goal * 0.3 : goal }); live.t = raw.t; // widths relative to the pen
  }
  const abs = s => s.pts.map(p => ({ x: p.x, y: p.y, w: p.w * pen }));
  function draw() {
    const ctx = canvas.getContext('2d'); ctx.clearRect(0, 0, PW, PH); ctx.fillStyle = color();
    for (const s of strokes) if (s.pts.length) ctx.fill(new Path2D(strokeOutline(abs(s))));
  }
  canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); live = { pts: [], t: e.timeStamp }; strokes.push(live); add(at(e)); draw(); });
  canvas.addEventListener('pointermove', e => { if (!live) return; for (const c of e.getCoalescedEvents?.() || [e]) add(at(c)); draw(); });
  for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, () => { if (live) { live = null; onChange(); } });
  return {
    get empty() { return !strokes.length; },
    undo() { strokes.pop(); draw(); onChange(); },
    clear() { strokes = []; draw(); onChange(); },
    redraw: draw,
    // The ink alone, width pixels wide, redrawn from the strokes so it stays sharp at any size.
    toCanvas(width = 1200) {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const s of strokes) for (const p of abs(s)) { x0 = Math.min(x0, p.x - p.w); y0 = Math.min(y0, p.y - p.w); x1 = Math.max(x1, p.x + p.w); y1 = Math.max(y1, p.y + p.w); }
      if (x1 < 0) return null;
      const m = pen, bw = x1 - x0 + 2 * m, bh = y1 - y0 + 2 * m, k = width / bw;
      const c = newCanvas(width, bh * k), ctx = c.getContext('2d'); ctx.fillStyle = color();
      for (const s of strokes) ctx.fill(new Path2D(strokeOutline(abs(s), k, x0 - m, y0 - m)));
      return c;
    },
  };
}
