// Draws a text label, with an optional box, on a PDF page at a spot given as a share of the page as the reader sees it (0 to 1 from the top left), upright even on rotated pages.
import { degrees, rgb } from '../vendor/pdf-lib.esm.min.js';
import { labelBox } from './labelBox.js';

export function drawPdfLabel(page, text, { x, y, font, size, color, box }) {
  const crop = page.getCropBox(), r = ((page.getRotation().angle % 360) + 360) % 360;
  const [W, H] = r % 180 ? [crop.height, crop.width] : [crop.width, crop.height];
  const b = labelBox(font.widthOfTextAtSize(text, size), size), vx = x * W, vy = H - y * H - b.h;
  // From the reader's view (y counted from the bottom) to the page's own corner, the same way pdf.js turns the page.
  const at = (px, py) => {
    const [ax, ay] = r === 90 ? [crop.width - py, px] : r === 180 ? [crop.width - px, crop.height - py] : r === 270 ? [py, crop.height - px] : [px, py];
    return { x: crop.x + ax, y: crop.y + ay, rotate: degrees(r) };
  };
  const white = rgb(1, 1, 1);
  if (box === 'outline') page.drawRectangle({ ...at(vx, vy), width: b.w, height: b.h, color: white, borderColor: color, borderWidth: Math.max(0.75, size / 12) });
  if (box === 'solid') page.drawRectangle({ ...at(vx, vy), width: b.w, height: b.h, color });
  page.drawText(text, { ...at(vx + b.pad, vy + b.base), size, font, color: box === 'solid' ? white : color });
}
