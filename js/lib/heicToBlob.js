// Decodes a HEIC/HEIF photo and re-encodes it. Browsers that read HEIC themselves (Safari) do it natively; the rest use the vendored heic-to (a recent libheif), loaded only when needed.
import { canvasToBlob } from './canvasToBlob.js';

export async function heicToBlob(file, type, quality) {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const c = document.createElement('canvas');
    c.width = bmp.width; c.height = bmp.height; c.getContext('2d').drawImage(bmp, 0, 0); bmp.close();
    return await canvasToBlob(c, type, quality);
  } catch {}
  try {
    const { heicTo } = await import('../vendor/heic-to.js');
    return await heicTo({ blob: file, type, quality });
  } catch (e) {
    const why = typeof e === 'string' ? e : e?.message;
    throw new Error(`Could not read ${file.name} as HEIC${why ? ': ' + why : ''}`);
  }
}
