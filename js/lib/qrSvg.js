// Why: the same QR code as drawQrCode, written as an SVG file that stays sharp at any print size (posters, menus, business cards).
import { qrEyes } from './qrEyes.js';

const rr = (x, y, w, h, r) => r <= 0 ? `M${x} ${y}h${w}v${h}h${-w}z` : `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}z`;

// logo: { href (a data URL), width, height } or null. Units are squares, so the file is tiny.
export function qrSvg(m, { dark = '#000000', background = '#ffffff', style = 'square', margin = 4, logo = null, logoShare = 0.22, px = 1024 } = {}) {
  const cells = m.size + margin * 2, eyes = qrEyes(m.size);
  const inEye = (r, c) => eyes.some(([er, ec]) => r >= er && r < er + 7 && c >= ec && c < ec + 7);
  const hole = logo ? Math.ceil(m.size * logoShare) | 1 : 0, h0 = (m.size - hole) / 2;
  const inHole = (r, c) => hole && r >= h0 - 0.5 && r < h0 + hole - 0.5 && c >= h0 - 0.5 && c < h0 + hole - 0.5;
  let d = '';
  for (let r = 0; r < m.size; r++) for (let c = 0; c < m.size; c++) {
    if (!m.dark(r, c) || inEye(r, c) || inHole(r, c)) continue;
    const x = c + margin, y = r + margin;
    if (style === 'dots') d += `M${x + 0.08} ${y + 0.5}a0.42 0.42 0 1 0 0.84 0a0.42 0.42 0 1 0 -0.84 0z`;
    else if (style === 'rounded' && !(m.dark(r - 1, c) || m.dark(r + 1, c) || m.dark(r, c - 1) || m.dark(r, c + 1))) d += rr(x, y, 1, 1, 0.45);
    else d += `M${x} ${y}h1v1h-1z`;
  }
  const round = style === 'square' ? 0 : style === 'dots' ? 2.2 : 1.4;
  for (const [er, ec] of eyes) {
    const x = ec + margin, y = er + margin;
    // Even-odd filling makes the inner square a hole in the ring, and the center dark again.
    d += rr(x, y, 7, 7, round) + rr(x + 1, y + 1, 5, 5, Math.max(0, round - 0.6)) + rr(x + 2, y + 2, 3, 3, round * 0.6);
  }
  let extra = '';
  if (logo) {
    const side = hole - 1, x = h0 + margin, s = Math.min(side / logo.width, side / logo.height);
    if (background) extra += `<rect x="${x - 0.5}" y="${x - 0.5}" width="${side + 1}" height="${side + 1}" rx="1" fill="${background}"/>`;
    extra += `<image href="${logo.href}" x="${x + (side - logo.width * s) / 2}" y="${x + (side - logo.height * s) / 2}" width="${logo.width * s}" height="${logo.height * s}"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${cells} ${cells}" width="${px}" height="${px}" shape-rendering="${style === 'square' ? 'crispEdges' : 'geometricPrecision'}">${background ? `<rect width="${cells}" height="${cells}" fill="${background}"/>` : ''}<path fill="${dark}" fill-rule="evenodd" d="${d}"/>${extra}</svg>`;
}
