// Lays out plain text as a simple A4 PDF with a title, wrapped lines, and page numbers, with the vendored pdf-lib. Its built-in Helvetica covers English and Western European letters; anything else is left out rather than breaking the file.
import { PDFDocument, StandardFonts, rgb } from '../vendor/pdf-lib.esm.min.js';

export async function textToPdf(title, text) {
  const pdf = await PDFDocument.create(), font = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const safe = s => s.replace(/[–—]/g, ', ').replace(/[^\n\x20-\x7E -ÿ‘’“”…€]/g, '');
  pdf.setTitle(safe(title)); pdf.setProducer('OfflinePixels'); pdf.setCreator('OfflinePixels');
  const W = 595.28, H = 841.89, M = 56, size = 11, lead = 16, width = W - M * 2;
  let page, y;
  const newPage = () => { page = pdf.addPage([W, H]); y = H - M; };
  // Splits one paragraph into lines that fit the page width.
  const wrap = line => {
    const out = []; let cur = '';
    for (const word of line.split(/\s+/)) {
      const next = cur ? `${cur} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) <= width || !cur) cur = next; else { out.push(cur); cur = word; }
    }
    return [...out, cur];
  };
  newPage();
  page.drawText(safe(title).slice(0, 90), { x: M, y: y - 18, size: 18, font: bold, color: rgb(0.08, 0.08, 0.1) }); y -= 44;
  for (const para of safe(text).split('\n')) {
    for (const line of para.trim() ? wrap(para) : ['']) {
      if (y < M + lead) newPage();
      if (line) page.drawText(line, { x: M, y, size, font, color: rgb(0.1, 0.1, 0.12) });
      y -= lead;
    }
    y -= 4;
  }
  const pages = pdf.getPages();
  pages.forEach((p, i) => p.drawText(`${i + 1} / ${pages.length}`, { x: W / 2 - 12, y: 28, size: 9, font, color: rgb(0.45, 0.45, 0.5) }));
  return new Blob([await pdf.save()], { type: 'application/pdf' });
}
