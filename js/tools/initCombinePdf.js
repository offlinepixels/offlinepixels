// Wires merge-pdf and images-to-pdf: build one PDF from an ordered list of PDFs and images. Each file shows its pages and size, and the new PDF is built a moment after every change, so its pages and size show before the button is pressed. With a JPG option, both versions are built and shown side by side, so the visitor sees what they save and what they give up.
import { PDFDocument } from '../vendor/pdf-lib.esm.min.js';
import { fileListEditor } from '../lib/fileListEditor.js';
import { isPdf } from '../lib/isPdf.js';
import { loadPdf } from '../lib/loadPdf.js';
import { addImagePage } from '../lib/addImagePage.js';
import { addPdfPagesAsJpg } from '../lib/addPdfPagesAsJpg.js';
import { pdfToBlob } from '../lib/pdfToBlob.js';
import { formatBytes } from '../lib/formatBytes.js';
import { downloadLink } from '../lib/downloadLink.js';
import { sizeChange } from '../lib/sizeChange.js';
import { openPdfJs } from '../lib/openPdfJs.js';
import { renderPdfPage } from '../lib/renderPdfPage.js';
import { addZoom } from '../lib/addZoom.js';
import { resultItem } from '../lib/resultItem.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const busy = text => [el('span', { className: 'spin', ariaHidden: 'true' }), text];
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
// The name for the new PDF: what the visitor typed, or a suggestion from the first file. Characters that file systems refuse are dropped.
const clean = t => t.replace(/\.pdf$/i, '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
const suggest = () => { const f = ed.list[0]; return f ? `${clean(f.name.replace(/\.[^.]+$/, '')) || 'combined'}-merged` : 'combined'; };
const pdfName = () => `${clean($('pdfname')?.value || '') || suggest()}.pdf`;

// Each PDF is read once and reused for its page count and for the merge.
const opened = new WeakMap();
const openPdf = f => { if (!opened.has(f)) opened.set(f, loadPdf(f)); return opened.get(f); };
// Keep as is, pictures as JPG, or every page as JPG (text turns into a picture).
const mode = () => $('shrink')?.value || 'keep';
// Images to PDF makes one PDF per image (Merge PDF is the tool that combines).
const each = () => $('outmode')?.value === 'each';
const jpgOpts = () => ({ quality: +$('jq').value / 100, dpi: +$('dpi').value });
const describe = async f => isPdf(f) ? `PDF, ${plural((await openPdf(f)).getPageCount(), 'page')}` : 'Image, 1 page';

// The totals line under the list: the files together, then the new PDF once it is built.
const sum = el('p', { className: 'mergesum', ariaLive: 'polite' });
$('list').after(sum);

// The preview of the new PDF: the selected page large and zoomable, and every page in a strip with the file it came from.
$('pdfname')?.addEventListener('input', () => { $('out').textContent = ''; });
const view = el('div', { className: 'mergeview', hidden: true }), strip = el('ol', { className: 'pagestrip', ariaLabel: 'Pages of the new PDF' }), pageInfo = el('p');
const bigA = el('canvas', { className: 'big', ariaLabel: 'Selected page, as is' }), bigB = el('canvas', { className: 'big', ariaLabel: 'Selected page, as JPG' });
const capA = el('figcaption', { textContent: 'As is' }), capB = el('figcaption', { textContent: 'As JPG' });
const figB = el('figure', {}, capB, bigB), pair = el('div', { className: 'pagepair' }, el('figure', {}, capA, bigA), figB);
view.append(pair, pageInfo, strip);
sum.after(view);
let shown = null, current = 0, detail = 900; // shown: { a: as is, b: as JPG or null }
const zoom = addZoom(pair, { onDetail: z => { const d = Math.min(3000, Math.round(900 * z)); if (d !== detail) { detail = d; showPage(current); } } });
let version = 0, built = null, timer;

const ed = fileListEditor($('list'), () => { $('out').textContent = ''; changed(); }, describe);
function changed() {
  const list = ed.list, me = ++version, how = mode();
  built = null; clearTimeout(timer); view.hidden = true;
  $('go').disabled = !list.length;
  if ($('pdfname')) $('pdfname').placeholder = suggest();
  if ($('nameRow')) $('nameRow').hidden = each();
  if ($('shrinkOpts')) { $('shrinkOpts').hidden = how === 'keep'; $('shrinkWarn').hidden = how !== 'pages'; }
  sum.hidden = !list.length;
  if (!list.length) return;
  const total = list.reduce((n, f) => n + f.size, 0), files = el('span', { textContent: `${plural(list.length, 'file')}, ${formatBytes(total)} together.` });
  sum.replaceChildren(files, ' ', el('span', {}, ...busy(how === 'keep' ? 'Working out the new PDF...' : 'Working out both versions...')));
  timer = setTimeout(async () => {
    try {
      const plain = await build(list.slice(), 'keep');
      const small = how === 'keep' ? null : await build(list.slice(), how, jpgOpts());
      if (me !== version) return;
      const singles = each() ? await Promise.all(list.map(f => build([f], how, jpgOpts()))) : null;
      if (me !== version) return;
      built = { me, plain, small, result: small || plain, singles };
      preview(me);
      if (singles) {
        const n = singles.reduce((t, r) => t + r.blob.size, 0);
        sum.replaceChildren(files, ' ', el('strong', { textContent: `${plural(list.length, 'PDF')}, one per image, ${formatBytes(n)} together ` }), sizeChange(total, n));
        return;
      }
      if (!small) sum.replaceChildren(files, ' ', el('strong', { textContent: `New PDF: ${plural(plain.pages, 'page')}, ${formatBytes(plain.blob.size)} ` }), sizeChange(total, plain.blob.size));
      else sum.replaceChildren(files, ' ', el('span', { textContent: `As is: ${formatBytes(plain.blob.size)}.` }), ' ',
        el('strong', { textContent: `As JPG: ${plural(small.pages, 'page')}, ${formatBytes(small.blob.size)} ` }), sizeChange(plain.blob.size, small.blob.size),
        ...(small.blob.size >= plain.blob.size ? [el('span', { className: 'mergehint', textContent: how === 'pages'
          ? 'The JPG version is bigger: these PDFs are mostly text, which is already tiny. Turning pages into pictures helps scanned or photo heavy PDFs. Keep as is here.'
          : 'The JPG version is not smaller: the pictures are already small. Keep as is here.' })] : []));
    } catch (e) { if (me === version) sum.replaceChildren(e.message); }
  }, 500);
}
async function build(list, how, jpg) {
  const doc = await PDFDocument.create(), from = [];
  for (const file of list) {
    if (isPdf(file) && how === 'pages') { const n = await addPdfPagesAsJpg(doc, file, jpg); for (let k = 0; k < n; k++) from.push(file.name); }
    else if (isPdf(file)) {
      const src = await openPdf(file);
      for (const p of await doc.copyPages(src, src.getPageIndices())) { doc.addPage(p); from.push(file.name); }
    } else { await addImagePage(doc, file, $('size').value, how === 'keep' ? null : jpg); from.push(file.name); }
  }
  return { blob: await pdfToBlob(doc), pages: doc.getPageCount(), from };
}

const close = pdf => { try { Promise.resolve(pdf?.destroy()).catch(() => {}); } catch { /* already closed */ } };
// Opens the new PDF (and the JPG version, to compare) with pdf.js and fills the strip; thumbnails draw one by one and stop if the list changes again.
async function preview(me) {
  const open = r => r ? openPdfJs(new File([r.blob], 'new.pdf')).catch(() => null) : null;
  const [a, b] = await Promise.all([open(built.plain), open(built.small)]);
  if (!a || me !== version) { close(a); close(b); return; }
  const old = shown; shown = { a, b }; current = 0; zoom.reset();
  close(old?.a); close(old?.b); // the old preview closes only once the new one is open
  figB.hidden = !b; pair.classList.toggle('two', !!b);
  const main = b || a, from = built.result.from;
  strip.replaceChildren(...from.map((name, i) => {
    const li = el('li', { title: `Page ${i + 1}, from ${name}` }, el('div', { className: 'ph' }), el('b', { textContent: i + 1 }), el('span', { textContent: name }));
    li.addEventListener('click', () => { zoom.reset(); showPage(i); });
    return li;
  }));
  view.hidden = false;
  showPage(0);
  try {
    for (let i = 0; i < Math.min(main.numPages, 300); i++) {
      if (shown?.a !== a) return;
      const page = await main.getPage(i + 1), w = page.getViewport({ scale: 1 }).width;
      const c = await renderPdfPage(page, 72 * 152 / w);
      if (shown?.a !== a) return;
      strip.children[i]?.firstChild.replaceWith(c);
    }
  } catch { /* the list changed and this preview was closed */ }
}
let drawing = 0;
const draw = (pdf, i, w) => pdf.getPage(i + 1).then(page => renderPdfPage(page, 72 * w / page.getViewport({ scale: 1 }).width)).catch(() => null);
const put = (canvas, c) => { canvas.width = c.width; canvas.height = c.height; canvas.getContext('2d').drawImage(c, 0, 0); };
async function showPage(i) {
  const s = shown; if (!s) return;
  current = i;
  const me = ++drawing, from = built?.result.from || [];
  for (const [n, li] of [...strip.children].entries()) li.classList.toggle('on', n === i);
  pageInfo.textContent = `${each() ? `PDF ${i + 1} of ${s.a.numPages}` : `Page ${i + 1} of ${s.a.numPages}`}${from[i] ? `, from ${from[i]}` : ''}${s.b ? '. Zoom in to compare the text.' : ''}`;
  const [ca, cb] = await Promise.all([draw(s.a, i, detail), s.b ? draw(s.b, i, detail) : null]);
  if (me !== drawing || s !== shown) return;
  if (ca) put(bigA, ca);
  if (cb) put(bigB, cb);
}

$('files').addEventListener('change', () => { ed.add($('files').files); $('files').value = ''; });
$('sort').addEventListener('click', () => ed.sortByName());
$('clear').addEventListener('click', () => ed.clear());
for (const id of ['size', 'shrink', 'jq', 'dpi', 'outmode']) $(id)?.addEventListener('change', () => { $('out').textContent = ''; changed(); });
$('jq')?.addEventListener('input', () => { $('jq').nextElementSibling.value = $('jq').value; });

// A result list (images to PDF) holds one row per PDF; a plain paragraph (merge PDF) holds the single download.
const putOut = (out, ...kids) => out.tagName === 'UL' ? out.replaceChildren(el('li', { className: kids.length === 2 ? 'busy' : '' }, ...kids)) : out.replaceChildren(...kids);
$('go').addEventListener('click', async () => {
  const out = $('out'), list = ed.list.slice(), total = list.reduce((n, f) => n + f.size, 0);
  putOut(out, ...busy('Making the PDF...'));
  try {
    if (each()) {
      const singles = built?.me === version && built.singles ? built.singles : await Promise.all(list.map(f => build([f], mode(), jpgOpts())));
      const used = new Map();
      out.replaceChildren(...singles.map((r, i) => {
        const f = list[i], base = clean(f.name.replace(/\.[^.]+$/, '')) || 'image', n = (used.get(base) || 0) + 1;
        used.set(base, n);
        const li = el('li');
        resultItem(li, r.blob, `${n > 1 ? `${base}-${n}` : base}.pdf`, `${plural(r.pages, 'page')}, ${formatBytes(r.blob.size)}`, { from: f.size });
        return li;
      }));
      addDownloadAll(out, 'images-as-pdf.zip');
      return;
    }
    const r = built?.me === version ? built.result : await build(list, mode(), jpgOpts());
    putOut(out, downloadLink(r.blob, pdfName()), ` ${plural(r.pages, 'page')}, ${formatBytes(r.blob.size)} `, sizeChange(total, r.blob.size));
  } catch (e) { putOut(out, e.message); }
});
