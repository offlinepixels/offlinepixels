// Wires the split-pdf page: keep pages, remove pages, or save every page as its own PDF.
import { PDFDocument } from '../vendor/pdf-lib.esm.min.js';
import { loadPdf } from '../lib/loadPdf.js';
import { parsePageRanges } from '../lib/parsePageRanges.js';
import { pdfToBlob } from '../lib/pdfToBlob.js';
import { formatBytes } from '../lib/formatBytes.js';
import { downloadLink } from '../lib/downloadLink.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';

const $ = id => document.getElementById(id);
let file, src;

async function pagesToPdf(idx) {
  const doc = await PDFDocument.create();
  for (const p of await doc.copyPages(src, idx)) doc.addPage(p);
  return pdfToBlob(doc);
}
function addLink(blob, name, pages) {
  const li = document.createElement('li');
  li.append(downloadLink(blob, name), ` ${pages} page${pages > 1 ? 's' : ''}, ${formatBytes(blob.size)}`);
  $('out').append(li);
}

$('file').addEventListener('change', async () => {
  $('out').textContent = ''; $('info').textContent = ''; src = null;
  file = $('file').files[0]; if (!file) return;
  try { src = await loadPdf(file); $('info').textContent = `${src.getPageCount()} pages`; }
  catch (e) { $('info').textContent = e.message; }
});

$('go').addEventListener('click', async () => {
  const out = $('out'); out.textContent = '';
  if (!src) return;
  try {
    const n = src.getPageCount(), text = $('pages').value.trim(), mode = $('mode').value;
    const picked = text ? parsePageRanges(text, n) : [...Array(n).keys()];
    const base = file.name.replace(/\.pdf$/i, '');
    if (mode === 'each') {
      for (const i of picked) addLink(await pagesToPdf([i]), `${base}-page${i + 1}.pdf`, 1);
      addDownloadAll(out, `${base}-pages.zip`);
      return;
    }
    const idx = mode === 'keep' ? picked : [...Array(n).keys()].filter(i => !picked.includes(i));
    if (!idx.length) throw new Error('That would leave no pages.');
    addLink(await pagesToPdf(idx), `${base}-${mode === 'keep' ? 'extract' : 'trimmed'}.pdf`, idx.length);
  } catch (e) { out.textContent = e.message; }
});
