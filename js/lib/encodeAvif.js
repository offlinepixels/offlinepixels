// Encodes a canvas as AVIF with the vendored libavif WebAssembly build (no browser can save AVIF from canvas yet). The work runs in a background worker so the page does not freeze; if the worker cannot start, it runs here instead. speed 0 to 10: higher is faster and a little bigger.
let worker, mod, next = 0;
const waiting = new Map();
const OPTS = { qualityAlpha: -1, denoiseLevel: 0, tileColsLog2: 0, tileRowsLog2: 0, subsample: 1, chromaDeltaQ: false, sharpness: 0, tune: 0, enableSharpYUV: false, bitDepth: 8, lossless: false };

function getWorker() {
  if (worker !== undefined) return worker;
  try {
    worker = new Worker(new URL('./avifWorker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => { const job = waiting.get(data.id); waiting.delete(data.id); data.error ? job.fail(new Error(data.error)) : job.done(data.bytes); };
    worker.onerror = () => { worker.terminate(); worker = null; for (const job of waiting.values()) job.retry(); waiting.clear(); };
  } catch { worker = null; }
  return worker;
}
async function onPage(pixels, w, h, quality, speed) {
  mod ||= import('../vendor/avif/avif_enc.js').then(m => m.default({ noInitialRun: true }));
  const out = (await mod).encode(new Uint8Array(pixels), w, h, { ...OPTS, quality: Math.round(quality * 100), speed });
  if (!out) throw new Error('AVIF encoding failed');
  return out;
}

export async function encodeAvif(canvas, quality, speed = 6) {
  const { width: w, height: h } = canvas, pixels = canvas.getContext('2d').getImageData(0, 0, w, h).data.buffer;
  const wk = getWorker();
  const bytes = !wk ? await onPage(pixels, w, h, quality, speed) : await new Promise((done, fail) => {
    const id = ++next;
    waiting.set(id, { done, fail, retry: () => onPage(pixels, w, h, quality, speed).then(done, fail) });
    wk.postMessage({ id, pixels, w, h, quality, speed });
  });
  return new Blob([bytes], { type: 'image/avif' });
}
