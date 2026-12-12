// Traces a picture into SVG shapes with the vendored ImageTracer, so it scales without blur (works best on logos and flat art).
import { loadScript } from './loadScript.js';
import { newCanvas } from './newCanvas.js';

export async function traceSvg(canvas, colors) {
  const ImageTracer = await loadScript('/js/vendor/imagetracer.js', 'ImageTracer');
  const s = Math.min(1, 1000 / Math.max(canvas.width, canvas.height)), c = s < 1 ? newCanvas(canvas.width * s, canvas.height * s, canvas) : canvas;
  const svg = ImageTracer.imagedataToSVG(c.getContext('2d').getImageData(0, 0, c.width, c.height), {
    numberofcolors: colors, colorquantcycles: 3, pathomit: 4, ltres: 1, qtres: 1, roundcoords: 1, scale: 1 / s, viewbox: true, strokewidth: 0,
  });
  return new Blob([svg], { type: 'image/svg+xml' });
}
