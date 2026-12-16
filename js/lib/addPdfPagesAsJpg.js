// Adds every page of a PDF to another PDF as a JPG picture of that page, at the same page size. This makes heavy PDFs much smaller, but the text becomes part of the picture: it can no longer be selected, copied, or searched.
import { openPdfJs } from './openPdfJs.js';
import { renderPdfPage } from './renderPdfPage.js';
import { canvasToBlob } from './canvasToBlob.js';

export async function addPdfPagesAsJpg(doc, file, { quality, dpi }) {
  const pdf = await openPdfJs(file);
  try {
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n), { width, height } = page.getViewport({ scale: 1 });
      const pic = await renderPdfPage(page, dpi);
      // JPG has no see-through, so the page is laid on white first.
      const c = Object.assign(document.createElement('canvas'), { width: pic.width, height: pic.height }), ctx = c.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(pic, 0, 0);
      const im = await doc.embedJpg(await (await canvasToBlob(c, 'image/jpeg', quality)).arrayBuffer());
      doc.addPage([width, height]).drawImage(im, { x: 0, y: 0, width, height });
    }
    return pdf.numPages;
  } finally { try { Promise.resolve(pdf.destroy()).catch(() => {}); } catch { /* closed */ } }
}
