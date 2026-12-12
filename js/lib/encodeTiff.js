// Writes one or more canvases as an uncompressed RGBA TIFF (several canvases make a multi-page TIFF), using the vendored UTIF for the headers.
import { loadScript } from './loadScript.js';

export async function encodeTiff(canvases) {
  const UTIF = await loadScript('/js/vendor/UTIF.js', 'UTIF');
  const ifd = (c, off) => ({ t256: [c.width], t257: [c.height], t258: [8, 8, 8, 8], t259: [1], t262: [2], t273: [off], t277: [4], t278: [c.height], t279: [c.width * c.height * 4], t282: [72], t283: [72], t284: [1], t296: [2], t338: [2] });
  const sizes = canvases.map(c => c.width * c.height * 4);
  const offsets = start => sizes.map((_, i) => start + sizes.slice(0, i).reduce((a, b) => a + b, 0));
  let head = new Uint8Array(UTIF.encode(canvases.map(c => ifd(c, 0))));
  const start = Math.ceil((head.length + 64) / 8) * 8;
  head = new Uint8Array(UTIF.encode(canvases.map((c, i) => ifd(c, offsets(start)[i]))));
  if (head.length > start) throw new Error('TIFF header too large');
  const pad = new Uint8Array(start - head.length);
  const pixels = canvases.map(c => new Uint8Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer));
  return new Blob([head, pad, ...pixels], { type: 'image/tiff' });
}
