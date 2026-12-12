// Opens any supported image (PNG, JPG, WebP, GIF, BMP, ICO, AVIF, SVG, HEIC, TIFF, PSD) as canvases: one per frame, page, or layer.
import { sniffImageType } from './sniffImageType.js';
import { loadImage } from './loadImage.js';
import { newCanvas } from './newCanvas.js';
import { sizeSvg } from './sizeSvg.js';
import { readGifFrames } from './readGifFrames.js';
import { webpFrameCount } from './webpFrameCount.js';
import { readWebpFrames } from './readWebpFrames.js';
import { readTiffPages } from './readTiffPages.js';
import { readPsd } from './readPsd.js';

export async function decodeImageFile(file, { limit = 1, layers = false, svgScale = 1, svgWidth = 0 } = {}) {
  const bytes = new Uint8Array(await file.arrayBuffer()), type = sniffImageType(bytes, file.name);
  const still = async src => { const img = await loadImage(src); return newCanvas(img.naturalWidth, img.naturalHeight, img); };
  if (type === 'svg') {
    const svg = sizeSvg(new TextDecoder().decode(bytes), svgWidth, svgScale);
    return { type, total: 1, frames: [{ canvas: await still(new File([svg.blob], file.name, { type: 'image/svg+xml' })) }] };
  }
  if (type === 'gif') { const r = await readGifFrames(bytes, limit); return { type, kind: 'animation', ...r }; }
  if (type === 'webp') {
    const n = webpFrameCount(bytes);
    if (n > 1) {
      const r = await readWebpFrames(bytes, limit);
      if (r) return { type, kind: 'animation', ...r };
      return { type, kind: 'animation', total: n, partial: true, frames: [{ canvas: await still(file) }] };
    }
  }
  if (type === 'tiff') { const r = await readTiffPages(bytes, limit); return { type, kind: 'pages', ...r }; }
  if (type === 'psd') {
    const r = readPsd(bytes, layers);
    return { type, kind: 'layers', total: r.count, frames: [{ canvas: r.merged, label: 'merged' }, ...(layers ? r.layers : [])] };
  }
  return { type, total: 1, frames: [{ canvas: await still(file) }] };
}
