// Wires the pdf-to-images page: render chosen pages at a DPI and offer each as PNG or JPG.
import { openPdfJs } from '../lib/openPdfJs.js';
import { renderPdfPage } from '../lib/renderPdfPage.js';
import { parsePageRanges } from '../lib/parsePageRanges.js';
import { canvasToBlob } from '../lib/canvasToBlob.js';
import { extForType } from '../lib/extForType.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';

const $ = id => document.getElementById(id);

$('go').addEventListener('click', async () => {
  const file = $('file').files[0], out = $('out'), status = $('status');
  out.textContent = ''; status.textContent = '';
  if (!file) return;
  try {
    const pdf = await openPdfJs(file), n = pdf.numPages, text = $('pages').value.trim();
    const pages = text ? parsePageRanges(text, n) : [...Array(n).keys()];
    const type = $('format').value, dpi = +$('dpi').value, base = file.name.replace(/\.pdf$/i, '');
    for (const [k, i] of pages.entries()) {
      status.textContent = `Rendering page ${k + 1} of ${pages.length}...`;
      const c = await renderPdfPage(await pdf.getPage(i + 1), dpi);
      const blob = await canvasToBlob(c, type, 0.92), li = document.createElement('li');
      resultItem(li, blob, `${base}-page${i + 1}.${extForType(type)}`, `${c.width}x${c.height}, ${formatBytes(blob.size)}`);
      out.append(li);
    }
    status.textContent = `${pages.length} of ${n} pages done.`;
    addDownloadAll(out, `${base}-images.zip`);
  } catch (e) { status.textContent = e.message; }
});
