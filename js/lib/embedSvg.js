// Wraps a picture inside an SVG file unchanged (exact pixels), for when a program asks for SVG but tracing would change the look.
import { canvasToBlob } from './canvasToBlob.js';
import { fileToDataURL } from './fileToDataURL.js';

export async function embedSvg(canvas) {
  const url = await fileToDataURL(await canvasToBlob(canvas, 'image/png')), { width: w, height: h } = canvas;
  return new Blob([`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><image width="${w}" height="${h}" xlink:href="${url}" href="${url}"/></svg>`], { type: 'image/svg+xml' });
}
