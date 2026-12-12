// Wires the rotate-pdf page: turn all or chosen pages by 90, 180, or 270 degrees.
import { degrees } from '../vendor/pdf-lib.esm.min.js';
import { loadPdf } from '../lib/loadPdf.js';
import { parsePageRanges } from '../lib/parsePageRanges.js';
import { pdfToBlob } from '../lib/pdfToBlob.js';
import { formatBytes } from '../lib/formatBytes.js';
import { downloadLink } from '../lib/downloadLink.js';

const $ = id => document.getElementById(id);

$('go').addEventListener('click', async () => {
  const file = $('file').files[0], out = $('out'); out.textContent = '';
  if (!file) return;
  try {
    const doc = await loadPdf(file), n = doc.getPageCount(), text = $('pages').value.trim();
    const idx = new Set(text ? parsePageRanges(text, n) : doc.getPageIndices());
    for (const i of idx) {
      const p = doc.getPage(i);
      p.setRotation(degrees((p.getRotation().angle + +$('deg').value) % 360));
    }
    const blob = await pdfToBlob(doc);
    out.append(downloadLink(blob, file.name.replace(/\.pdf$/i, '') + '-rotated.pdf'), ` ${idx.size} of ${n} pages rotated, ${formatBytes(blob.size)}`);
  } catch (e) { out.textContent = e.message; }
});
