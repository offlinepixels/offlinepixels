// Wires the pdf-to-images page: every page shows as a thumbnail with a tick box (in step with the Pages box), the tapped page shows large at the chosen format, and the size of the result is estimated before converting. Long PDFs convert with a progress bar and a Stop button, and list as compact rows so the page stays fast.
import { openPdfJs } from '../lib/openPdfJs.js';
import { renderPdfPage } from '../lib/renderPdfPage.js';
import { parsePageRanges } from '../lib/parsePageRanges.js';
import { pageRangeText } from '../lib/pageRangeText.js';
import { canvasToBlob } from '../lib/canvasToBlob.js';
import { extForType } from '../lib/extForType.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';
import { downloadLink } from '../lib/downloadLink.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';
import { addZoom } from '../lib/addZoom.js';
import { sizeChange } from '../lib/sizeChange.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const busy = text => [el('span', { className: 'spin', ariaHidden: 'true' }), text];
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const close = pdf => { try { Promise.resolve(pdf?.destroy()).catch(() => {}); } catch { /* closed */ } };
const COMPACT = 12; // past this many images, results list without thumbnails
// none: every tick is off. The Pages box cannot say that (blank means all), so this flag does.
// Before and after: the PDF's own size next to the images' size, as a line with the size bars.
function compare(bytes, count, about) {
  const fmt = type() === 'image/jpeg' ? 'JPG' : 'PNG', part = count < cards.length ? ` (the PDF holds all ${cards.length} pages)` : '';
  return el('span', { className: 'compare' }, `As PDF: ${formatBytes(file.size)}${part}. As ${fmt}: ${about ? 'about ' : ''}${formatBytes(bytes)}. `, sizeChange(file.size, bytes));
}
let none = false, file, pdf, cards = [], focus = 0, detail = 900, drawing = 0, version = 0, timer, stop = false;

const grid = $('pagegrid'), view = $('pageview'), big = view.querySelector('canvas'), bigInfo = view.querySelector('p'), sum = $('imgsum');
const zoom = addZoom(big, { onDetail: z => { const d = Math.min(3000, Math.round(900 * z)); if (d !== detail) { detail = d; showBig(); } } });
const type = () => $('format').value, dpi = () => +$('dpi').value;

function picked() { if (none) return []; const n = cards.length, t = $('pages').value.trim(); return t ? parsePageRanges(t, n) : [...Array(n).keys()]; }
// Real image sizes already measured, by page, format and resolution, so ticking pages again does not redraw them.
const sizes = new Map(), key = i => `${i}|${type()}|${dpi()}`;
// Ticks follow the Pages box. The estimate measures up to 6 picked pages spread through the PDF (all of them when 6 or fewer), since pages differ a lot in weight, and scales their average to the rest.
function refresh() {
  if (!cards.length) return;
  const me = ++version; clearTimeout(timer);
  let list;
  try { list = picked(); $('pages').setCustomValidity(''); }
  catch (e) { $('pages').setCustomValidity(e.message); sum.textContent = e.message; $('go').disabled = true; return; }
  const set = new Set(list);
  cards.forEach((c, i) => { c.tick.checked = set.has(i); c.li.classList.toggle('chosen', set.has(i)); c.li.classList.toggle('skip', !set.has(i)); });
  $('go').disabled = !list.length;
  if (!list.length) { sum.textContent = 'Tick the pages you want as images.'; return; }
  sum.replaceChildren(el('strong', { textContent: `${plural(list.length, 'image')}.` }), ' ', el('span', {}, ...busy('Working out the size...')));
  timer = setTimeout(async () => {
    const n = Math.min(6, list.length), sample = [...new Set([...Array(n).keys()].map(k => list[Math.round(k * (list.length - 1) / Math.max(1, n - 1))]))];
    const p0 = await pdf.getPage(list[0] + 1).catch(() => null); if (!p0 || me !== version) return;
    const vp = p0.getViewport({ scale: dpi() / 72 }), w = Math.floor(vp.width), h = Math.floor(vp.height);
    for (const i of sample) {
      if (sizes.has(key(i))) continue;
      const page = await pdf.getPage(i + 1).catch(() => null); if (!page || me !== version) return;
      const c = await renderPdfPage(page, dpi()), blob = await canvasToBlob(c, type(), 0.92); c.width = 0;
      if (me !== version) return;
      sizes.set(key(i), blob.size);
    }
    const known = list.filter(i => sizes.has(key(i))), got = known.reduce((a, i) => a + sizes.get(key(i)), 0);
    const exact = known.length === list.length, total = exact ? got : Math.round(got + (got / known.length) * (list.length - known.length));
    const kids = [el('strong', { textContent: `${plural(list.length, 'image')}, ${w} x ${h} px${list.length > 1 ? ' (page ' + (list[0] + 1) + ')' : ''}, ${exact ? '' : 'about '}${formatBytes(total)}${list.length > 1 ? ' together' : ''}.` }), compare(total, list.length, !exact)];
    if (total > 400 * 1024 * 1024) kids.push(el('span', { className: 'mergehint', textContent: 'That is a lot for a browser to hold. Pick fewer pages, a lower resolution, or JPG.' }));
    sum.replaceChildren(...kids);
  }, 500);
}

function show(i) { if (i !== focus) zoom.reset(); focus = i; cards.forEach((c, k) => c.li.classList.toggle('on', k === i)); view.hidden = false; showBig(); }
// The large view shows the page the way the image will look: JPG pages pass through JPG first.
async function showBig() {
  if (!pdf) return;
  const me = ++drawing, i = focus, page = await pdf.getPage(i + 1).catch(() => null); if (!page) return;
  const vp = page.getViewport({ scale: dpi() / 72 });
  bigInfo.textContent = `Page ${i + 1} of ${cards.length}: ${Math.floor(vp.width)} x ${Math.floor(vp.height)} px as ${type() === 'image/jpeg' ? 'JPG' : 'PNG'}`;
  let c = await renderPdfPage(page, 72 * detail / page.getViewport({ scale: 1 }).width);
  if (type() === 'image/jpeg') { const b = await canvasToBlob(c, 'image/jpeg', 0.92); c = await createImageBitmap(b); }
  if (me !== drawing) return;
  big.width = c.width; big.height = c.height; big.getContext('2d').drawImage(c, 0, 0);
}

$('file').addEventListener('change', async () => {
  $('out').textContent = ''; $('status').textContent = ''; grid.textContent = ''; sum.textContent = ''; cards = [];
  view.hidden = true; $('pdfview').hidden = true; $('info').textContent = ''; close(pdf); pdf = null;
  none = false; sizes.clear();
  file = $('file').files[0]; if (!file) return;
  const mine = file;
  pdf = await openPdfJs(file).catch(e => { $('status').textContent = e.message; return null; });
  if (!pdf || file !== mine) return;
  $('info').textContent = `${plural(pdf.numPages, 'page')}, ${formatBytes(file.size)}`;
  cards = [...Array(pdf.numPages).keys()].map(i => {
    const tick = el('input', { type: 'checkbox' }), thumb = el('canvas');
    const li = el('li', {}, el('button', { type: 'button', className: 'pg', ariaLabel: `Show page ${i + 1}` }, thumb, el('b', { textContent: i + 1 })), el('label', { className: 'pgtick' }, tick, ' Save'));
    li.querySelector('.pg').onclick = () => show(i);
    tick.onchange = () => { const now = cards.map((c, k) => c.tick.checked ? k : -1).filter(k => k >= 0); none = !now.length; $('pages').value = now.length === cards.length ? '' : pageRangeText(now); refresh(); };
    return { li, tick, thumb };
  });
  grid.replaceChildren(...cards.map(c => c.li));
  $('pdfview').hidden = false;
  refresh(); show(0);
  for (let i = 0; i < cards.length && i < 500; i++) {
    const c = await pdf.getPage(i + 1).then(p => renderPdfPage(p, 72 * 150 / p.getViewport({ scale: 1 }).width)).catch(() => null);
    if (file !== mine) return;
    if (c) { cards[i].thumb.width = c.width; cards[i].thumb.height = c.height; cards[i].thumb.getContext('2d').drawImage(c, 0, 0); }
  }
});
for (const id of ['format', 'dpi']) $(id).addEventListener('change', () => { refresh(); showBig(); });
$('pages').addEventListener('input', () => { none = false; clearTimeout(refresh.t); refresh.t = setTimeout(refresh, 300); });
$('pickall').addEventListener('click', () => { none = false; $('pages').value = ''; refresh(); });
$('picknone').addEventListener('click', () => { none = true; $('pages').value = ''; refresh(); });

$('stop').addEventListener('click', () => { stop = true; });
$('go').addEventListener('click', async () => {
  const out = $('out'), status = $('status'), prog = $('progress'), bar = $('bar');
  out.textContent = ''; status.textContent = '';
  if (!pdf) return;
  try {
    const pages = picked(), t = type(), d = dpi(), base = file.name.replace(/\.pdf$/i, ''), compact = pages.length > COMPACT;
    stop = false; prog.hidden = false; bar.max = pages.length; bar.value = 0; $('go').disabled = true;
    // With many images, the ZIP button sits on top and each row is a plain link, so hundreds of big pictures are not all drawn on screen.
    const rows = compact ? el('ul', { className: 'imglist' }) : out;
    if (compact) out.append(el('li', { className: 'zipslot' }), el('li', { className: 'listwrap' }, rows));
    let done = 0, bytes = 0;
    for (const [k, i] of pages.entries()) {
      if (stop) break;
      prog.querySelector('span').textContent = `Page ${k + 1} of ${pages.length}`;
      const c = await renderPdfPage(await pdf.getPage(i + 1), d);
      const blob = await canvasToBlob(c, t, 0.92), name = `${base}-page${i + 1}.${extForType(t)}`, li = el('li');
      if (compact) li.append(downloadLink(blob, name), el('small', { textContent: ` ${c.width} x ${c.height}, ${formatBytes(blob.size)}` }));
      else resultItem(li, blob, name, `${c.width} x ${c.height}, ${formatBytes(blob.size)}`);
      c.width = 0; // frees the page's pixels right away
      rows.append(li); done++; bytes += blob.size; sizes.set(`${i}|${t}|${d}`, blob.size); bar.value = done;
    }
    status.replaceChildren(stop ? `Stopped: ${done} of ${pages.length} pages done. ` : `${plural(done, 'page')} done. `);
    if (done) status.append(compare(bytes, done, false));
    if (compact) { addDownloadAll(rows, `${base}-images.zip`); const z = rows.querySelector('.ziprow'); if (z) out.querySelector('.zipslot').replaceChildren(...z.childNodes); z?.remove(); }
    else addDownloadAll(out, `${base}-images.zip`);
  } catch (e) { status.textContent = e.message; }
  finally { prog.hidden = true; $('go').disabled = false; refresh(); }
});
