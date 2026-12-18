// Rebuilds a PDF with every page as one JPEG picture at a set sharpness and quality: the strongest way to make a PDF small, though its text can no longer be selected.
import { PDFDocument } from '../vendor/pdf-lib.esm.min.js';
import { renderPdfPage } from './renderPdfPage.js';

// pdf: an open pdf.js document. dpi: sharpness (72 is screen size, 150 is good for print). quality: JPEG 0 to 1. gray: black and white pages.
// stop() is asked between pages, so a long job can be cancelled; onPage(n) reports progress.
export async function pdfAsPictures(pdf, { dpi = 120, quality = 0.6, gray = false } = {}, { onPage = () => {}, stop = () => false } = {}) {
  const out = await PDFDocument.create();
  for (let n = 1; n <= pdf.numPages; n++) {
    if (stop()) throw new Error('Stopped');
    onPage(n);
    const page = await pdf.getPage(n), size = page.getViewport({ scale: 1 });
    const c = await renderPdfPage(page, dpi);
    if (gray) {
      // Pixel by pixel, since older Safari ignores canvas filters.
      const ctx = c.getContext('2d'), d = ctx.getImageData(0, 0, c.width, c.height), p = d.data;
      for (let i = 0; i < p.length; i += 4) p[i] = p[i + 1] = p[i + 2] = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
      ctx.putImageData(d, 0, 0);
    }
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', quality));
    const img = await out.embedJpg(new Uint8Array(await blob.arrayBuffer()));
    out.addPage([size.width, size.height]).drawImage(img, { x: 0, y: 0, width: size.width, height: size.height });
    page.cleanup();
    c.width = c.height = 0; // free the page's pixels before the next one
  }
  return out.save({ useObjectStreams: true });
}
