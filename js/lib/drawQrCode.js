// Why: paints a QR code onto a canvas in the chosen colors and dot style, with an optional logo in the middle; the same drawing is the preview and the saved PNG.
import { qrEyes } from './qrEyes.js';

// style: square, rounded, or dots. background: a color, or '' for see-through. margin in squares (4 is the standard quiet zone).
export function drawQrCode(canvas, m, { px = 1024, dark = '#000000', background = '#ffffff', style = 'square', margin = 4, logo = null, logoShare = 0.22 } = {}) {
  const cells = m.size + margin * 2, k = px / cells;
  canvas.width = canvas.height = px;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, px, px);
  if (background) { ctx.fillStyle = background; ctx.fillRect(0, 0, px, px); }
  const eyes = qrEyes(m.size), inEye = (r, c) => eyes.some(([er, ec]) => r >= er && r < er + 7 && c >= ec && c < ec + 7);
  // The squares under the logo are left empty, so the logo sits on a clean patch.
  const hole = logo ? Math.ceil(m.size * logoShare) | 1 : 0, h0 = (m.size - hole) / 2;
  const inHole = (r, c) => hole && r >= h0 - 0.5 && r < h0 + hole - 0.5 && c >= h0 - 0.5 && c < h0 + hole - 0.5;
  ctx.fillStyle = dark;
  const at = n => (n + margin) * k;
  for (let r = 0; r < m.size; r++) for (let c = 0; c < m.size; c++) {
    if (!m.dark(r, c) || inEye(r, c) || inHole(r, c)) continue;
    if (style === 'dots') { ctx.beginPath(); ctx.arc(at(c) + k / 2, at(r) + k / 2, k * 0.42, 0, Math.PI * 2); ctx.fill(); }
    else if (style === 'rounded') {
      // Corners round off only where no neighbor joins them, so lines of squares stay smooth.
      const n = m.dark(r - 1, c), s = m.dark(r + 1, c), w = m.dark(r, c - 1), e = m.dark(r, c + 1), rad = k * 0.45;
      ctx.beginPath(); ctx.roundRect(at(c), at(r), k + 0.5, k + 0.5, [!n && !w ? rad : 0, !n && !e ? rad : 0, !s && !e ? rad : 0, !s && !w ? rad : 0]); ctx.fill();
    } else ctx.fillRect(at(c), at(r), Math.ceil(k), Math.ceil(k));
  }
  // The eyes: a 7 square ring and a 3 square center, rounded to match the dots.
  const round = style === 'square' ? 0 : k * (style === 'dots' ? 2.2 : 1.4);
  for (const [er, ec] of eyes) {
    const x = at(ec), y = at(er);
    ctx.beginPath(); ctx.roundRect(x, y, 7 * k, 7 * k, round); ctx.roundRect(x + k, y + k, 5 * k, 5 * k, Math.max(0, round - k * 0.6)); ctx.fill('evenodd');
    ctx.beginPath(); ctx.roundRect(x + 2 * k, y + 2 * k, 3 * k, 3 * k, round * 0.6); ctx.fill();
  }
  if (logo) {
    const side = (hole - 1) * k, x = at(h0 - 0.5) + k / 2, y = x;
    const lw = logo.naturalWidth || logo.width, lh = logo.naturalHeight || logo.height, s = Math.min(side / lw, side / lh);
    if (background) { ctx.fillStyle = background; ctx.beginPath(); ctx.roundRect(x - k / 2, y - k / 2, side + k, side + k, k); ctx.fill(); }
    ctx.drawImage(logo, x + (side - lw * s) / 2, y + (side - lh * s) / 2, lw * s, lh * s);
  }
  return canvas;
}
