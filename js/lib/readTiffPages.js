// Decodes the pages of a TIFF with the vendored UTIF (which needs a zlib inflate, supplied by fflate) into canvases.
import { unzlibSync } from '../vendor/fflate.js';
import { loadScript } from './loadScript.js';
import { rgbaToCanvas } from './rgbaToCanvas.js';

export async function readTiffPages(bytes, limit = Infinity) {
  window.pako ||= { inflate: d => unzlibSync(d) };
  const UTIF = await loadScript('/js/vendor/UTIF.js', 'UTIF');
  const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const pages = UTIF.decode(buf).filter(ifd => ifd.t256 && !(ifd.t254 && ifd.t254[0] & 1));
  if (!pages.length) throw new Error('No pictures found in this TIFF');
  const frames = pages.slice(0, limit).map((ifd, i) => {
    UTIF.decodeImage(buf, ifd);
    return { canvas: rgbaToCanvas(UTIF.toRGBA8(ifd), ifd.width, ifd.height), label: `page${i + 1}` };
  });
  return { frames, total: pages.length };
}
