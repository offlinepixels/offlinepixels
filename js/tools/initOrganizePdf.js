// Wires the organize-pdf page: show page thumbnails, then rebuild the PDF in the typed order (reorder, remove, repeat pages).
import { PDFDocument } from '../vendor/pdf-lib.esm.min.js';
import { openPdfJs } from '../lib/openPdfJs.js';
import { renderPdfPage } from '../lib/renderPdfPage.js';
import { loadPdf } from '../lib/loadPdf.js';
import { parsePageRanges } from '../lib/parsePageRanges.js';
import { pdfToBlob } from '../lib/pdfToBlob.js';
import { formatBytes } from '../lib/formatBytes.js';
import { downloadLink } from '../lib/downloadLink.js';

const $ = id => document.getElementById(id);
let count = 0, run = 0;

$('file').addEventListener('change', async () => {
  const file = $('file').files[0], thumbs = $('thumbs'), me = ++run;
  thumbs.textContent = ''; $('out').textContent = ''; count = 0;
  if (!file) return;
  try {
    const pdf = await openPdfJs(file);
    count = pdf.numPages; $('order').value = count > 1 ? `1-${count}` : '1';
    $('out').textContent = `${count} pages. Type the new order below.`;
    for (let i = 1; i <= Math.min(count, 300) && me === run; i++) {
      const page = await pdf.getPage(i), dpi = 72 * 110 / Math.max(...page.getViewport({ scale: 1 }).viewBox.slice(2));
      const li = document.createElement('li'); li.append(await renderPdfPage(page, dpi), String(i));
      if (me === run) thumbs.append(li);
    }
  } catch (e) { $('out').textContent = e.message; }
});

$('reverse').addEventListener('click', () => { if (count) $('order').value = count > 1 ? `${count}-1` : '1'; });
$('reset').addEventListener('click', () => { if (count) $('order').value = count > 1 ? `1-${count}` : '1'; });

$('go').addEventListener('click', async () => {
  const file = $('file').files[0], out = $('out'); out.textContent = '';
  if (!file) return;
  try {
    const src = await loadPdf(file), order = parsePageRanges($('order').value, src.getPageCount());
    if (!order.length) throw new Error('Type at least one page number');
    const doc = await PDFDocument.create();
    for (const p of await doc.copyPages(src, order)) doc.addPage(p);
    const blob = await pdfToBlob(doc);
    out.append(downloadLink(blob, file.name.replace(/\.pdf$/i, '') + '-organized.pdf'), ` ${order.length} pages, ${formatBytes(blob.size)}`);
  } catch (e) { out.textContent = e.message; }
});
