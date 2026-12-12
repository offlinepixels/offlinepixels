// Wires the add-page-numbers page: stamp "1", "Page 1 of 9" and so on onto chosen pages of a PDF.
import { StandardFonts, rgb } from '../vendor/pdf-lib.esm.min.js';
import { loadPdf } from '../lib/loadPdf.js';
import { parsePageRanges } from '../lib/parsePageRanges.js';
import { drawUprightText } from '../lib/drawUprightText.js';
import { pdfToBlob } from '../lib/pdfToBlob.js';
import { formatBytes } from '../lib/formatBytes.js';
import { downloadLink } from '../lib/downloadLink.js';

const $ = id => document.getElementById(id);

$('go').addEventListener('click', async () => {
  const file = $('file').files[0], out = $('out'); out.textContent = '';
  if (!file) return;
  try {
    const doc = await loadPdf(file), n = doc.getPageCount(), text = $('pages').value.trim();
    const idx = text ? [...new Set(parsePageRanges(text, n))].sort((a, b) => a - b) : doc.getPageIndices();
    const font = await doc.embedFont(StandardFonts.Helvetica), size = +$('size').value || 11;
    const start = parseInt($('start').value, 10) || 1;
    const total = idx.length + start - 1, fmt = $('style').value;
    idx.forEach((i, k) => {
      const num = start + k;
      const label = fmt.replace('{n}', num).replace('{total}', total);
      drawUprightText(doc.getPage(i), label, { font, size, color: rgb(0.1, 0.1, 0.1), where: $('where').value, margin: 28 });
    });
    const blob = await pdfToBlob(doc);
    out.append(downloadLink(blob, file.name.replace(/\.pdf$/i, '') + '-numbered.pdf'), ` ${idx.length} of ${n} pages numbered, ${formatBytes(blob.size)}`);
  } catch (e) { out.textContent = e.message; }
});
