// Wires Compress PDF: keep the text and shrink the photos inside, or turn every page into a picture; a size limit tries stronger settings until the file fits.
import { shrinkPdfImages } from '../lib/shrinkPdfImages.js';
import { pdfAsPictures } from '../lib/pdfAsPictures.js';
import { openPdfJs } from '../lib/openPdfJs.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';
import { track } from '../lib/track.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
// From best quality to smallest; Light, Medium, and A lot are fixed steps, a size limit searches the whole ladder.
const LADDER = {
  text: [{ maxSide: 2400, quality: 0.8 }, { maxSide: 2000, quality: 0.72 }, { maxSide: 1600, quality: 0.65 }, { maxSide: 1300, quality: 0.55 }, { maxSide: 1000, quality: 0.45 }, { maxSide: 800, quality: 0.38 }, { maxSide: 600, quality: 0.3 }, { maxSide: 450, quality: 0.25 }],
  pictures: [{ dpi: 150, quality: 0.75 }, { dpi: 130, quality: 0.65 }, { dpi: 110, quality: 0.55 }, { dpi: 96, quality: 0.5 }, { dpi: 80, quality: 0.42 }, { dpi: 72, quality: 0.35 }, { dpi: 60, quality: 0.3 }, { dpi: 50, quality: 0.25 }],
};
const STEP = { light: 1, medium: 2, strong: 4 };
let mode = 'text', stopped = false;

for (const b of document.querySelectorAll('[data-mode]')) b.addEventListener('click', () => {
  mode = b.dataset.mode;
  document.querySelectorAll('[data-mode]').forEach(x => x.setAttribute('aria-pressed', x === b));
});
$('level').addEventListener('input', () => { $('ownrow').hidden = $('level').value !== 'own'; });
$('files').addEventListener('change', () => {
  const f = [...$('files').files], total = f.reduce((s, x) => s + x.size, 0);
  $('info').textContent = f.length ? `${f.length} ${f.length === 1 ? 'PDF' : 'PDFs'}, ${formatBytes(total)}` : '';
  $('out').textContent = '';
});
$('stop').addEventListener('click', () => { stopped = true; $('progress').textContent = 'Stopping...'; });
const say = text => { $('progress').textContent = text; };

// One try at one step of the ladder: the new PDF's bytes.
async function attempt(file, step, gray, label) {
  const s = { ...LADDER[mode][step], gray };
  if (mode === 'text') {
    say(`${label}: shrinking the photos inside...`);
    try { return (await shrinkPdfImages(await file.arrayBuffer(), s)).bytes; }
    catch (e) { throw new Error(/encrypt/i.test(e.message) ? 'this PDF is password protected' : 'could not read this file as a PDF'); }
  }
  const pdf = await openPdfJs(file);
  try { return await pdfAsPictures(pdf, s, { onPage: n => say(`${label}: page ${n} of ${pdf.numPages}...`), stop: () => stopped }); }
  finally { try { Promise.resolve(pdf.loadingTask?.destroy?.() ?? pdf.destroy?.()).catch(() => {}); } catch { /* already closed */ } }
}

// The best looking step that fits under the limit, found by halving the ladder (about three tries instead of eight).
async function underLimit(file, limit, gray, name) {
  const steps = LADDER[mode].length;
  let lo = 0, hi = steps - 1, best = null, smallest = null, tries = 0;
  while (lo <= hi) {
    if (stopped) throw new Error('Stopped');
    const mid = (lo + hi) >> 1, bytes = await attempt(file, mid, gray, `${name}, try ${++tries}`);
    if (!smallest || bytes.length < smallest.length) smallest = bytes;
    if (bytes.length <= limit) { best = bytes; hi = mid - 1; } else lo = mid + 1;
  }
  return { bytes: best || smallest, fits: !!best };
}

$('go').addEventListener('click', async () => {
  const out = $('out'), files = [...$('files').files];
  out.textContent = '';
  if (!files.length) { out.textContent = 'Choose a PDF first.'; return; }
  const level = $('level').value, gray = $('gray').checked;
  // Counted in thousands, the stricter way, so the file also fits forms that count 1 MB as 1,000,000 bytes.
  const kb = level === 'own' ? Math.max(20, +$('own').value || 300) : /^\d+$/.test(level) ? +level : 0, limit = kb * 1000;
  const limitText = kb >= 1000 && kb % 1000 === 0 ? `${kb / 1000} MB` : `${kb} KB`;
  stopped = false; $('go').disabled = true; $('stop').hidden = false;
  for (const file of files) {
    const li = out.appendChild(el('li', { textContent: `Compressing ${file.name}...` }));
    try {
      let bytes, fits = true;
      if (limit && file.size <= limit) { bytes = new Uint8Array(await file.arrayBuffer()); }
      else if (limit) ({ bytes, fits } = await underLimit(file, limit, gray, file.name));
      else bytes = await attempt(file, STEP[level], gray, file.name);
      const smaller = bytes.length < file.size;
      const blob = new Blob([smaller ? bytes : await file.arrayBuffer()], { type: 'application/pdf' });
      const why = limit && file.size <= limit ? `already under ${limitText}, left as it is`
        : !smaller ? (mode === 'text' ? 'no photos inside could shrink; try Smallest' : 'could not get smaller, left as it is')
        : !fits ? `the smallest it gets is ${formatBytes(blob.size)}${mode === 'text' ? ' with the text kept; try Smallest' : gray ? '' : '; try Black and white'}`
        : mode === 'text' ? 'text kept' : 'pages as pictures';
      resultItem(li, blob, `${file.name.replace(/\.pdf$/i, '')}-compressed.pdf`, `${formatBytes(blob.size)}, ${why}`, { from: file.size });
    } catch (e) {
      li.textContent = e.message === 'Stopped' ? `${file.name}: stopped.` : `${file.name}: ${e.message}`;
      if (stopped) break;
    }
  }
  addDownloadAll(out, 'compressed-pdfs.zip');
  say(stopped ? 'Stopped.' : '');
  $('go').disabled = false; $('stop').hidden = true;
  track('compress_pdf', { mode, level: limit ? 'limit' : level, gray: gray ? 1 : 0, count: files.length });
});
