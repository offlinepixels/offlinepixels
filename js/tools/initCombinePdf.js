// Wires merge-pdf and images-to-pdf: build one PDF from an ordered list of PDFs and images.
import { PDFDocument } from '../vendor/pdf-lib.esm.min.js';
import { fileListEditor } from '../lib/fileListEditor.js';
import { isPdf } from '../lib/isPdf.js';
import { loadPdf } from '../lib/loadPdf.js';
import { addImagePage } from '../lib/addImagePage.js';
import { pdfToBlob } from '../lib/pdfToBlob.js';
import { formatBytes } from '../lib/formatBytes.js';
import { downloadLink } from '../lib/downloadLink.js';

const $ = id => document.getElementById(id);
const ed = fileListEditor($('list'), list => { $('go').disabled = !list.length; $('out').textContent = ''; });

$('files').addEventListener('change', () => { ed.add($('files').files); $('files').value = ''; });
$('sort').addEventListener('click', () => ed.sortByName());
$('clear').addEventListener('click', () => ed.clear());

$('go').addEventListener('click', async () => {
  const out = $('out'); out.textContent = 'Working...';
  try {
    const doc = await PDFDocument.create();
    for (const file of ed.list) {
      if (isPdf(file)) {
        const src = await loadPdf(file);
        for (const p of await doc.copyPages(src, src.getPageIndices())) doc.addPage(p);
      } else await addImagePage(doc, file, $('size').value);
    }
    const blob = await pdfToBlob(doc);
    out.textContent = '';
    out.append(downloadLink(blob, 'combined.pdf'), ` ${doc.getPageCount()} pages, ${formatBytes(blob.size)}`);
  } catch (e) { out.textContent = e.message; }
});
