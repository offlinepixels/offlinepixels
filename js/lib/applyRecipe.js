// Runs one photo through a batch recipe (resize, look, watermark, format, size limit) and returns the new picture, so the preview and the saved files follow the same steps in the same order.
import { fitSize } from './fitSize.js';
import { photoFilters } from './photoFilters.js';
import { filterMatrix } from './filterMatrix.js';
import { applyColorMatrix } from './applyColorMatrix.js';
import { drawWatermark } from './drawWatermark.js';
import { canvasToBlob } from './canvasToBlob.js';
import { jpegUnder } from './jpegUnder.js';
import { outputType } from './outputType.js';

const LOOKS = Object.fromEntries(photoFilters().map(f => [f.key, f.steps]));

// r: { resize: { on, long }, look, mark: { on, text, where, opacity, size, color }, format ('same' or a type), quality, under (KB, JPG only, 0 for none) }
// long caps the preview size; the saved file uses the recipe's own size.
export async function applyRecipe(img, file, r, { long } = {}) {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  let size = r.resize.on && Math.max(iw, ih) > r.resize.long ? fitSize(iw, ih, { maxW: r.resize.long, maxH: r.resize.long }) : { width: iw, height: ih };
  const full = size;
  if (long && Math.max(size.width, size.height) > long) size = fitSize(size.width, size.height, { maxW: long, maxH: long });
  const c = document.createElement('canvas'); c.width = size.width; c.height = size.height;
  const ctx = c.getContext('2d'); ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, size.width, size.height);
  if (r.look && r.look !== 'original' && LOOKS[r.look]) applyColorMatrix(c, filterMatrix(LOOKS[r.look]));
  if (r.mark.on && r.mark.text.trim()) {
    await document.fonts.ready;
    drawWatermark(ctx, size.width, size.height, { kind: 'text', text: r.mark.text.trim(), where: r.mark.where, opacity: r.mark.opacity, sizePct: r.mark.size, color: r.mark.color, font: 'System', bold: true });
  }
  // Same as the original keeps JPG, PNG, and WebP; AVIF, which few browsers can write, becomes JPG.
  const same = outputType(file), type = r.format !== 'same' ? r.format : same === 'image/avif' ? 'image/jpeg' : same;
  if (type === 'image/jpeg' && r.under > 0 && !long) {
    const { blob, fits } = await jpegUnder(c, r.under * 1000, r.quality);
    return { blob, type, width: full.width, height: full.height, fits, canvas: c };
  }
  const blob = await canvasToBlob(c, type, r.quality);
  return { blob, type, width: full.width, height: full.height, fits: true, canvas: c };
}
