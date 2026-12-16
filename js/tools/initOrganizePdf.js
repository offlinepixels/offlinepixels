// Wires the organize-pdf page: the pages show in their new order, and each can be moved, copied, or left out with its own buttons or by dragging. The order box stays in step for typing, left out pages wait below to be put back, the tapped page shows large, and the new PDF's size is worked out as you go.
import { PDFDocument } from '../vendor/pdf-lib.esm.min.js';
import { openPdfJs } from '../lib/openPdfJs.js';
import { renderPdfPage } from '../lib/renderPdfPage.js';
import { loadPdf } from '../lib/loadPdf.js';
import { parsePageRanges } from '../lib/parsePageRanges.js';
import { pageOrderText } from '../lib/pageOrderText.js';
import { pdfToBlob } from '../lib/pdfToBlob.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';
import { addZoom } from '../lib/addZoom.js';
import { sizeChange } from '../lib/sizeChange.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const busy = text => [el('span', { className: 'spin', ariaHidden: 'true' }), text];
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const close = pdf => { try { Promise.resolve(pdf?.destroy()).catch(() => {}); } catch { /* closed */ } };
const svg = d => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = { back: svg('<path d="M15 5 8 12l7 7"/>'), next: svg('<path d="m9 5 7 7-7 7"/>'), copy: svg('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>'), cut: svg('<path d="M6 6l12 12M18 6 6 18"/>') };
// order: the new PDF, as page numbers of the original counted from 0 (a page can appear twice).
let file, src, pdf, n = 0, order = [], thumbs = [], focus = 0, detail = 900, drawing = 0, version = 0, timer;
const KEY = 'organize-pdf:order', fileKey = f => `${f.name}|${f.size}|${f.lastModified}`;
const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify({ file: fileKey(file), order })); } catch { /* storage full or off */ } };
const saved = () => { try { const v = JSON.parse(sessionStorage.getItem(KEY)); return v?.file === fileKey(file) && v.order.every(i => i < n) ? v.order : null; } catch { return null; } };

const grid = $('pagegrid'), outs = $('leftout'), view = $('pageview'), big = view.querySelector('canvas'), bigInfo = view.querySelector('p'), sum = $('orgsum');
const zoom = addZoom(big, { onDetail: z => { const d = Math.min(3000, Math.round(900 * z)); if (d !== detail) { detail = d; showBig(); } } });

// A copy of the page's thumbnail, since one page can show more than once.
function thumb(i) { const c = el('canvas'), t = thumbs[i]; if (t) { c.width = t.width; c.height = t.height; c.getContext('2d').drawImage(t, 0, 0); } c.dataset.page = i; return c; }
const btn = (cls, title, icon, fn) => { const b = el('button', { type: 'button', className: `turnbtn ${cls}`, title, ariaLabel: title, innerHTML: icon }); b.onclick = fn; return b; };
// typed: the change came from the order box, so its text is left as the person typed it.
const set = (next, at, typed) => { order = next; save(); draw(typed); show(at ?? focus); };

function draw(typed) {
  $('out').textContent = '';
  const seen = new Map(); order.forEach(i => seen.set(i, (seen.get(i) || 0) + 1));
  grid.replaceChildren(...order.map((i, k) => {
    const moved = i !== k, twice = seen.get(i) > 1;
    const note = el('span', { className: 'part', textContent: twice ? `page ${i + 1}, copy` : `was page ${i + 1}`, hidden: !moved && !twice });
    const li = el('li', { draggable: true, className: moved || twice ? 'moved' : '' },
      el('button', { type: 'button', className: 'pg', ariaLabel: `Show page ${k + 1} of the new PDF` }, el('span', { className: 'turnbox' }, thumb(i)), el('b', { textContent: k + 1 })), note,
      el('span', { className: 'turnrow' },
        btn('', 'Move earlier', ICON.back, () => k && set(order.toSpliced(k - 1, 2, order[k], order[k - 1]), k - 1)),
        btn('', 'Move later', ICON.next, () => k < order.length - 1 && set(order.toSpliced(k, 2, order[k + 1], order[k]), k + 1)),
        btn('', 'Copy this page', ICON.copy, () => set(order.toSpliced(k + 1, 0, i), k + 1)),
        btn('cut', 'Leave this page out', ICON.cut, () => set(order.toSpliced(k, 1), Math.min(k, order.length - 2)))));
    li.querySelector('.pg').onclick = () => show(k);
    li.classList.toggle('on', k === focus);
    // Dragging a page onto another puts it in that place.
    li.ondragstart = e => { e.dataTransfer.setData('text/plain', String(k)); e.dataTransfer.effectAllowed = 'move'; li.classList.add('dragging'); };
    li.ondragend = () => li.classList.remove('dragging');
    li.ondragover = e => { e.preventDefault(); li.classList.add('dropat'); };
    li.ondragleave = () => li.classList.remove('dropat');
    li.ondrop = e => { e.preventDefault(); li.classList.remove('dropat'); const from = +e.dataTransfer.getData('text/plain'); if (from === k || Number.isNaN(from)) return; const next = order.toSpliced(from, 1); next.splice(k, 0, order[from]); set(next, k); };
    return li;
  }));
  const gone = [...Array(n).keys()].filter(i => !seen.has(i));
  $('leftwrap').hidden = !gone.length;
  outs.replaceChildren(...gone.map(i => {
    // A page put back goes right after the nearest earlier page that is still in, so it lands near where it was.
    const at = () => { const before = order.filter(j => j < i); return before.length ? order.lastIndexOf(Math.max(...before)) + 1 : 0; };
    const back = el('button', { type: 'button', className: 'putback', textContent: 'Put back' });
    back.onclick = () => { const k = at(); set(order.toSpliced(k, 0, i), k); };
    return el('li', { className: 'gone' }, el('span', { className: 'turnbox' }, thumb(i)), el('b', { textContent: `Page ${i + 1}` }), back);
  }));
  const text = order.length ? pageOrderText(order) : '';
  if (!typed) $('order').value = text;
  $('go').disabled = !order.length;
  estimate(gone.length, order.length - seen.size);
}

// Builds the new PDF quietly a moment after each change, to show its real size.
function estimate(gone, extra) {
  const me = ++version; clearTimeout(timer);
  const same = order.length === n && order.every((i, k) => i === k);
  const what = [plural(order.length, 'page'), gone && `${gone} left out`, extra && `${extra} repeated`].filter(Boolean).join(', ');
  if (!order.length) { sum.textContent = 'Every page is left out. Put at least one back.'; return; }
  if (same) { sum.replaceChildren(el('strong', { textContent: `${what}, in the same order as now.` }), ' Move, copy, or leave out pages with the buttons under each one, or drag them.'); return; }
  sum.replaceChildren(el('strong', { textContent: `New PDF: ${what}.` }), ' ', el('span', {}, ...busy('Working out the size...')));
  timer = setTimeout(async () => {
    try {
      const blob = await build(); if (me !== version) return;
      sum.replaceChildren(el('strong', { textContent: `New PDF: ${what}, ${formatBytes(blob.size)} ` }), sizeChange(file.size, blob.size));
    } catch (e) { if (me === version) sum.textContent = e.message; }
  }, 600);
}
async function build() {
  src ||= await loadPdf(file);
  const doc = await PDFDocument.create();
  for (const p of await doc.copyPages(src, order)) doc.addPage(p);
  return pdfToBlob(doc);
}

function show(k) {
  if (!order.length) { view.hidden = true; return; }
  k = Math.max(0, Math.min(k, order.length - 1));
  if (k !== focus) zoom.reset(); focus = k;
  [...grid.children].forEach((li, j) => li.classList.toggle('on', j === k));
  view.hidden = false; showBig();
}
async function showBig() {
  if (!pdf || !order.length) return;
  const me = ++drawing, k = Math.min(focus, order.length - 1), i = order[k];
  bigInfo.textContent = `Page ${k + 1} of ${order.length} in the new PDF${i !== k ? ` (page ${i + 1} of the original)` : ''}`;
  const c = await pdf.getPage(i + 1).then(p => renderPdfPage(p, 72 * detail / p.getViewport({ scale: 1 }).width)).catch(() => null);
  if (!c || me !== drawing) return;
  big.width = c.width; big.height = c.height; big.getContext('2d').drawImage(c, 0, 0);
}

$('file').addEventListener('change', async () => {
  $('out').textContent = ''; grid.textContent = ''; outs.textContent = ''; sum.textContent = ''; $('info').textContent = '';
  view.hidden = true; $('orgview').hidden = true; close(pdf); pdf = null; src = null; order = []; thumbs = []; n = 0; focus = 0;
  file = $('file').files[0]; if (!file) return;
  const mine = file;
  pdf = await openPdfJs(file).catch(e => { sum.textContent = e.message; $('orgview').hidden = false; return null; });
  if (!pdf || file !== mine) return;
  n = pdf.numPages;
  $('info').textContent = `${plural(n, 'page')}, ${formatBytes(file.size)}`;
  order = saved() || [...Array(n).keys()];
  $('orgview').hidden = false;
  draw(); show(0);
  // Thumbnails fill in as they are drawn; every copy of a page on screen gets it.
  for (let i = 0; i < n && i < 500; i++) {
    const c = await pdf.getPage(i + 1).then(p => renderPdfPage(p, 72 * 150 / p.getViewport({ scale: 1 }).width)).catch(() => null);
    if (file !== mine) return;
    if (!c) continue;
    thumbs[i] = c;
    for (const t of document.querySelectorAll(`#orgview canvas[data-page="${i}"]`)) { t.width = c.width; t.height = c.height; t.getContext('2d').drawImage(c, 0, 0); }
  }
});

$('order').addEventListener('input', () => {
  clearTimeout(timer);
  timer = setTimeout(() => {
    try { const next = parsePageRanges($('order').value, n); $('order').setCustomValidity(''); set(next, null, true); }
    catch (e) { $('order').setCustomValidity(e.message); sum.textContent = e.message; $('go').disabled = true; }
  }, 500);
});
$('order').addEventListener('blur', () => { if (n && !$('order').validationMessage) $('order').value = order.length ? pageOrderText(order) : ''; });
$('reverse').addEventListener('click', () => { if (n) set(order.toReversed(), 0); });
$('oddeven').addEventListener('click', () => { if (n) set([...order.filter((_, k) => k % 2 === 0), ...order.filter((_, k) => k % 2 === 1)], 0); });
$('reset').addEventListener('click', () => { if (n) set([...Array(n).keys()], 0); });

$('go').addEventListener('click', async () => {
  const out = $('out'); out.textContent = '';
  if (!file || !order.length) return;
  $('go').disabled = true;
  try {
    const blob = await build(), li = el('li'); out.append(li);
    resultItem(li, blob, file.name.replace(/\.pdf$/i, '') + '-organized.pdf', `${plural(order.length, 'page')}, ${formatBytes(blob.size)}`, { from: file.size });
  } catch (e) { out.textContent = e.message; }
  finally { $('go').disabled = false; }
});
