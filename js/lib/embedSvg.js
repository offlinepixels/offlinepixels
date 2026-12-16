// Wraps a picture inside an SVG file unchanged (exact pixels), for when a program asks for SVG but tracing would change the look. Given the original file (PNG, JPG, WebP), its bytes go in as they are, so the SVG stays close to the original size.
import { canvasToBlob } from './canvasToBlob.js';
import { fileToDataURL } from './fileToDataURL.js';

export async function embedSvg(canvas, original) {
  const keep = /^image\/(png|jpeg|webp)$/.test(original?.type || '');
  const url = await fileToDataURL(keep ? original : await canvasToBlob(canvas, 'image/png')), { width: w, height: h } = canvas;
  return new Blob([`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><image width="${w}" height="${h}" xlink:href="${url}"/></svg>`], { type: 'image/svg+xml' });
}
