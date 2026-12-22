// Reads the printed text in a picture with Tesseract (vendored in js/vendor/tesseract), loaded only when first needed and kept for the next picture.
import Tesseract from '../vendor/tesseract/tesseract.esm.min.js';

const BASE = '/js/vendor/tesseract/';
let ready = null, report = () => {};

// source: a canvas or image. onProgress(share 0 to 1, words) follows loading and reading. enlarge: false skips doubling small pictures (live camera reading, where speed matters more).
export async function readImageText(source, { onProgress = () => {}, enlarge = true } = {}) {
  report = onProgress;
  ready ??= Tesseract.createWorker('eng', 1, {
    workerPath: BASE + 'worker.min.js', corePath: BASE + 'core', langPath: BASE + 'lang', gzip: true,
    cacheMethod: 'none', // the language file comes from this site each time (the browser's own cache keeps it); nothing is stored by the tool
    logger: m => report(m.progress || 0, m.status === 'recognizing text' ? 'Reading the text' : 'Loading the text reader'),
  }).catch(e => { ready = null; throw e; });
  const worker = await ready;
  // Small text reads better a little bigger: pictures under about 1800 pixels are doubled first.
  const w = source.naturalWidth || source.width, h = source.naturalHeight || source.height, k = enlarge && Math.max(w, h) < 1800 ? 2 : 1;
  let input = source;
  if (k > 1) {
    input = document.createElement('canvas'); input.width = w * k; input.height = h * k;
    const ctx = input.getContext('2d'); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(source, 0, 0, input.width, input.height);
  }
  const { data } = await worker.recognize(input);
  return { text: data.text.replace(/\n{3,}/g, '\n\n').trim(), confidence: data.confidence };
}
