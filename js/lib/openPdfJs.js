// Opens a PDF with pdf.js (for rendering pages to images), pointing it at the vendored worker, fonts, and decoders.
import * as pdfjs from '../vendor/pdfjs/pdf.min.mjs';

const BASE = '/js/vendor/pdfjs/';
pdfjs.GlobalWorkerOptions.workerSrc = BASE + 'pdf.worker.min.mjs';

export async function openPdfJs(file) {
  try {
    return await pdfjs.getDocument({
      data: new Uint8Array(await file.arrayBuffer()),
      cMapUrl: BASE + 'cmaps/', cMapPacked: true, standardFontDataUrl: BASE + 'standard_fonts/',
      wasmUrl: BASE + 'wasm/', iccUrl: BASE + 'iccs/',
    }).promise;
  } catch (e) {
    throw new Error(e.name === 'PasswordException' ? `${file.name} is password protected` : `Could not read ${file.name} as a PDF`);
  }
}
