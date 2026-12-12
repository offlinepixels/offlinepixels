// Draws text on a PDF page at a spot as the reader sees it (corner or edge), staying upright even on rotated pages.
import { degrees } from '../vendor/pdf-lib.esm.min.js';

export function drawUprightText(page, text, { font, size, color, where, margin }) {
  const box = page.getCropBox(), r = ((page.getRotation().angle % 360) + 360) % 360;
  const [W, H] = r % 180 ? [box.height, box.width] : [box.width, box.height];
  const tw = font.widthOfTextAtSize(text, size), [v, h] = where.split('-');
  const vx = h === 'left' ? margin : h === 'right' ? W - margin - tw : (W - tw) / 2;
  const vy = v === 'top' ? H - margin - size : margin;
  const [x, y] = r === 90 ? [box.width - vy, vx] : r === 180 ? [box.width - vx, box.height - vy] : r === 270 ? [vy, box.height - vx] : [vx, vy];
  page.drawText(text, { x: box.x + x, y: box.y + y, size, font, color, rotate: degrees(r) });
}
