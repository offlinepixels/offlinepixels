// Traces a picture into SVG shapes with the vendored ImageTracer, so it scales without blur (works best on logos and flat art). The work runs in a background worker so the page does not freeze; if the worker cannot start, it runs here instead.
import { loadScript } from './loadScript.js';
import { newCanvas } from './newCanvas.js';
import { tracePalette } from './tracePalette.js';

let worker, next = 0;
const waiting = new Map();
function getWorker() {
  if (worker !== undefined) return worker;
  try {
    worker = new Worker(new URL('./traceWorker.js', import.meta.url));
    worker.onmessage = ({ data }) => { const job = waiting.get(data.id); waiting.delete(data.id); data.error ? job.fail(new Error(data.error)) : job.done(data.svg); };
    worker.onerror = () => { worker.terminate(); worker = null; for (const job of waiting.values()) job.retry(); waiting.clear(); };
  } catch { worker = null; }
  return worker;
}
const onPage = async (image, options) => (await loadScript('/js/vendor/imagetracer.js', 'ImageTracer')).imagedataToSVG(image, options);

// detail 1 is the normal setting; lower drops more small specks and smooths curves for a cleaner, smaller file.
export async function traceSvg(canvas, colors, detail = 1) {
  // Big pictures are traced at 1000 pixels to keep it quick. Small ones stay as they are: enlarging them first only adds stair steps or a ragged fringe.
  const s = Math.min(1, 1000 / Math.max(canvas.width, canvas.height)), c = s < 1 ? newCanvas(canvas.width * s, canvas.height * s, canvas) : canvas;
  const image = c.getContext('2d').getImageData(0, 0, c.width, c.height);
  const options = { pal: tracePalette(image, colors), numberofcolors: colors, colorquantcycles: 3, pathomit: Math.round(4 / detail), ltres: 1 / detail, qtres: 1 / detail, roundcoords: 1, scale: 1 / s, viewbox: true,
    // Each shape gets a thin outline in its own color: without it, hairline gaps between neighboring shapes let the page show through and the whole picture looks lighter.
    strokewidth: Math.round(100 / s) / 100 };
  const wk = getWorker();
  const svg = !wk ? await onPage(image, options) : await new Promise((done, fail) => {
    const id = ++next;
    waiting.set(id, { done, fail, retry: () => onPage(image, options).then(done, fail) });
    wk.postMessage({ id, image, options });
  });
  return new Blob([svg], { type: 'image/svg+xml' });
}
