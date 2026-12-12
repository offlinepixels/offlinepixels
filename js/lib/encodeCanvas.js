// Saves one canvas in any output format the converter offers, applying the background, quality, and SVG settings.
import { canvasToBlob } from './canvasToBlob.js';
import { flattenCanvas } from './flattenCanvas.js';
import { encodeAvif } from './encodeAvif.js';
import { encodeGif } from './encodeGif.js';
import { encodeBmp } from './encodeBmp.js';
import { encodeTiff } from './encodeTiff.js';
import { encodeIco } from './encodeIco.js';
import { traceSvg } from './traceSvg.js';
import { embedSvg } from './embedSvg.js';

export function encodeCanvas(canvas, fmt, { quality = 0.85, bg = '#ffffff', svgMode = 'trace', colors = 16 } = {}) {
  switch (fmt) {
    case 'jpeg': return canvasToBlob(flattenCanvas(canvas, bg), 'image/jpeg', quality);
    case 'webp': return canvasToBlob(canvas, 'image/webp', quality);
    case 'avif': return encodeAvif(canvas, quality);
    case 'gif': return encodeGif([{ canvas }]);
    case 'bmp': return encodeBmp(flattenCanvas(canvas, bg));
    case 'tiff': return encodeTiff([canvas]);
    case 'ico': return encodeIco(canvas);
    case 'svg': return svgMode === 'embed' ? embedSvg(canvas) : traceSvg(canvas, colors);
    default: return canvasToBlob(canvas, 'image/png');
  }
}
