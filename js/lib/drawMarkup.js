// Draws a screenshot with its marks (arrows, boxes, steps, text, highlight, blur) at full size, so the preview and the saved file come from the same code.
// Each mark is { kind, x1, y1, x2, y2, color, size, text, n } in the picture's own pixels; size is a line width in pixels.
export function drawMarkup(canvas, img, marks) {
  const W = img.naturalWidth || img.width, H = img.naturalHeight || img.height;
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(img, 0, 0, W, H);
  const box = m => ({ x: Math.min(m.x1, m.x2), y: Math.min(m.y1, m.y2), w: Math.abs(m.x2 - m.x1), h: Math.abs(m.y2 - m.y1) });
  for (const m of marks) {
    const s = m.size, b = box(m);
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = ctx.fillStyle = m.color; ctx.lineWidth = s;
    if (m.kind === 'blur') {
      // Blocks big enough that text under them cannot be read back; drawn from the plain picture, not from earlier marks.
      const cell = Math.max(8, Math.round(Math.max(b.w, b.h) / 14), s * 3);
      if (b.w >= 2 && b.h >= 2) {
        const cw = Math.max(1, Math.ceil(b.w / cell)), ch = Math.max(1, Math.ceil(b.h / cell));
        const tiny = new OffscreenCanvas(cw, ch).getContext('2d');
        tiny.drawImage(img, b.x, b.y, b.w, b.h, 0, 0, cw, ch);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(tiny.canvas, 0, 0, cw, ch, b.x, b.y, b.w, b.h);
      }
    } else if (m.kind === 'cover') {
      ctx.fillRect(b.x, b.y, b.w, b.h);
    } else if (m.kind === 'highlight') {
      // Plain see-through color, so it shows on dark screenshots too (a multiply highlighter vanishes on black).
      ctx.globalAlpha = 0.4;
      ctx.fillRect(b.x, b.y, b.w, b.h);
    } else if (m.kind === 'box') {
      const r = Math.min(s * 1.5, b.w / 2, b.h / 2);
      ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, r); ctx.stroke();
    } else if (m.kind === 'arrow') {
      const dx = m.x2 - m.x1, dy = m.y2 - m.y1, len = Math.hypot(dx, dy);
      if (len >= 1) {
        const a = Math.atan2(dy, dx), head = Math.min(len * 0.6, s * 4.5), wing = Math.PI / 7;
        const bx = m.x2 - Math.cos(a) * head * 0.8, by = m.y2 - Math.sin(a) * head * 0.8;
        ctx.beginPath(); ctx.moveTo(m.x1, m.y1); ctx.lineTo(bx, by); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(m.x2, m.y2);
        ctx.lineTo(m.x2 - Math.cos(a - wing) * head, m.y2 - Math.sin(a - wing) * head);
        ctx.lineTo(m.x2 - Math.cos(a + wing) * head, m.y2 - Math.sin(a + wing) * head);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    } else if (m.kind === 'step') {
      const r = s * 4;
      ctx.beginPath(); ctx.arc(m.x1, m.y1, r, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = Math.max(1, s * 0.5); ctx.strokeStyle = '#fff'; ctx.stroke();
      ctx.fillStyle = light(m.color) ? '#111' : '#fff';
      ctx.font = `700 ${Math.round(r * 1.15)}px system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(m.n), m.x1, m.y1 + r * 0.05);
    } else if (m.kind === 'text' && m.text) {
      const fs = Math.round(s * 6), pad = fs * 0.3;
      ctx.font = `700 ${fs}px system-ui, sans-serif`; ctx.textBaseline = 'top';
      const lines = m.text.split('\n'), w = Math.max(...lines.map(l => ctx.measureText(l).width));
      ctx.beginPath(); ctx.roundRect(m.x1, m.y1, w + pad * 2, lines.length * fs * 1.2 + pad * 1.6, pad); ctx.fill();
      ctx.fillStyle = light(m.color) ? '#111' : '#fff';
      lines.forEach((l, i) => ctx.fillText(l, m.x1 + pad, m.y1 + pad + i * fs * 1.2));
    }
    ctx.restore();
  }
  return canvas;
}

// Light colors get dark writing on them so step numbers and text stay readable.
function light(hex) {
  const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 165;
}
