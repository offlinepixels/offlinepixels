// Stamps a signature picture (and, if asked, the date under it) onto PDF pages where the person placed it, keeping the rest of the PDF as it was.
import { PDFDocument, StandardFonts, rgb, degrees } from '../vendor/pdf-lib.esm.min.js';

// spots: [{ page (0 based), box: { x, y, w, h } in PDF points, as the corners convertToPdfPoint gave for the shown page }].
// Each spot carries the page's rotation, so the signature reads upright the way the page is shown.
export async function signPdf(bytes, png, spots, { date = '', color = '#111111' } = {}) {
  let doc;
  try { doc = await PDFDocument.load(bytes); }
  catch (e) { throw new Error(/encrypt/i.test(e.message) ? 'This PDF has a password. Remove it first with Protect or unlock PDF.' : 'Could not read this file as a PDF.'); }
  const img = await doc.embedPng(png), font = date ? await doc.embedFont(StandardFonts.Helvetica) : null;
  const n = parseInt(color.slice(1), 16), ink = rgb((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
  const pages = doc.getPages();
  for (const s of spots) {
    const page = pages[s.page]; if (!page) continue;
    const r = s.rotation || 0;
    page.drawImage(img, { x: s.x, y: s.y, width: s.w, height: s.h, rotate: degrees(r) });
    if (font) {
      const size = Math.max(6, Math.min(14, s.h * 0.28));
      // The date sits just under the signature, in its reading direction.
      const rad = r * Math.PI / 180, down = size * 1.3;
      page.drawText(date, { x: s.x + Math.sin(rad) * down, y: s.y - Math.cos(rad) * down, size, font, color: ink, rotate: degrees(r) });
    }
  }
  return doc.save();
}
