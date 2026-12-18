// Wires Sign a PDF: make a signature (draw, type, or picture), tap the shown page to place it, drag or remove it, on any number of pages, then save the signed PDF.
import { signaturePad } from '../lib/signaturePad.js';
import { signatureFonts } from '../lib/signatureFonts.js';
import { signPdf } from '../lib/signPdf.js';
import { openPdfJs } from '../lib/openPdfJs.js';
import { loadImage } from '../lib/loadImage.js';
import { cleanSignature } from '../lib/cleanSignature.js';
import { inkToTransparent } from '../lib/inkToTransparent.js';
import { trimTransparent } from '../lib/trimTransparent.js';
import { canvasHasAlpha } from '../lib/canvasHasAlpha.js';
import { newCanvas } from '../lib/newCanvas.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';
import { track } from '../lib/track.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
let sig = 'draw', pdf = null, pageNo = 1, viewport = null, picture = null, spots = [], drawn = 0, sigUrl = '';
const ink = () => $('ink').value;
const pad = signaturePad($('pad'), { color: ink, onChange: refresh });

// The signature as a see-through canvas, or null while there is none yet.
function signature() {
  if (sig === 'draw') return pad.empty ? null : pad.toCanvas(1200);
  if (sig === 'type') {
    const text = $('name').value.trim(); if (!text) return null;
    const font = `"${$('font').value}", cursive`, size = 200, m = newCanvas(1, 1).getContext('2d'); m.font = `${size}px ${font}`;
    const c = newCanvas(m.measureText(text).width + size, size * 2), ctx = c.getContext('2d');
    ctx.font = `${size}px ${font}`; ctx.fillStyle = ink(); ctx.textBaseline = 'middle'; ctx.fillText(text, size / 2, size);
    return trimTransparent(c);
  }
  if (!picture) return null;
  // A see-through PNG is used as it is; a photo of paper is cleaned and its paper made see-through.
  const flat = newCanvas(picture.naturalWidth, picture.naturalHeight, picture);
  return trimTransparent(canvasHasAlpha(flat) ? flat : inkToTransparent(cleanSignature(picture, { trim: true }), ink()));
}
let sigCanvas = null;
// Every placed signature on screen shows the current signature picture.
function refresh() {
  sigCanvas = signature();
  sigUrl = sigCanvas ? sigCanvas.toDataURL('image/png') : '';
  for (const img of document.querySelectorAll('.sigspot img')) img.src = sigUrl;
  showSpots();
}

for (const b of document.querySelectorAll('[data-sig]')) b.addEventListener('click', () => {
  sig = b.dataset.sig;
  document.querySelectorAll('[data-sig]').forEach(x => x.setAttribute('aria-pressed', x === b));
  $('drawbox').hidden = sig !== 'draw'; $('typebox').hidden = sig !== 'type'; $('picbox').hidden = sig !== 'picture';
  refresh();
});
$('undo').addEventListener('click', () => pad.undo());
$('clear').addEventListener('click', () => pad.clear());
$('font').replaceChildren(...signatureFonts().map(f => el('option', { value: f, textContent: f === 'cursive' ? 'Handwriting (this device)' : f })));
for (const id of ['name', 'font']) $(id).addEventListener('input', refresh);
$('ink').addEventListener('input', () => { pad.redraw(); refresh(); });
$('sigfile').addEventListener('change', async () => {
  const f = $('sigfile').files[0]; picture = null;
  if (f) try { picture = await loadImage(f); } catch (e) { $('placed').textContent = e.message; }
  refresh();
});
$('size').addEventListener('input', () => { for (const s of spots) s.w = +$('size').value / 100; showSpots(); });

// Pages: the shown page is drawn by pdf.js; spots are kept as shares of the page, so they fit any screen width.
async function showPage() {
  if (!pdf) return;
  const me = ++drawn, page = await pdf.getPage(pageNo), sheet = $('sheet');
  const base = page.getViewport({ scale: 1 }), scale = Math.min(2, Math.max(0.5, (sheet.clientWidth || 700) * (devicePixelRatio || 1) / base.width));
  const vp = page.getViewport({ scale }), c = $('page');
  c.width = vp.width; c.height = vp.height;
  await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
  if (me !== drawn) return;
  viewport = vp;
  $('which').textContent = `Page ${pageNo} of ${pdf.numPages}`;
  showSpots();
}
function showSpots() {
  for (const n of document.querySelectorAll('.sigspot')) n.remove();
  if (!viewport) return;
  const ratio = sigCanvas ? sigCanvas.height / sigCanvas.width : 0.35;
  spots.forEach((s, i) => {
    if (s.page !== pageNo) return;
    const box = el('div', { className: 'sigspot' }, el('img', { src: sigUrl, alt: '' }), el('button', { type: 'button', className: 'sigx', textContent: 'x', ariaLabel: 'Remove this signature' }));
    Object.assign(box.style, { left: `${s.x * 100}%`, top: `${s.y * 100}%`, width: `${s.w * 100}%`, aspectRatio: `${1 / ratio}` });
    if ($('date').checked) box.dataset.date = today();
    box.querySelector('.sigx').addEventListener('click', e => { e.stopPropagation(); spots.splice(i, 1); showSpots(); });
    dragSpot(box, s);
    $('sheet').append(box);
  });
  const total = spots.length, here = spots.filter(s => s.page === pageNo).length;
  $('placed').textContent = !sigCanvas ? 'Make your signature first, then tap the page where it goes.'
    : total ? `Signature placed ${total} ${total === 1 ? 'time' : 'times'}${pdf && pdf.numPages > 1 ? ` (${here} on this page)` : ''}. Tap again to add it somewhere else.` : 'Tap the page where your signature goes.';
}
function dragSpot(box, s) {
  box.addEventListener('pointerdown', e => {
    if (e.target.closest('.sigx')) return;
    e.preventDefault(); box.setPointerCapture(e.pointerId);
    const r = $('sheet').getBoundingClientRect(), start = { x: e.clientX, y: e.clientY, sx: s.x, sy: s.y };
    const move = ev => { s.x = Math.min(0.98, Math.max(-0.02, start.sx + (ev.clientX - start.x) / r.width)); s.y = Math.min(0.98, Math.max(-0.02, start.sy + (ev.clientY - start.y) / r.height)); box.style.left = `${s.x * 100}%`; box.style.top = `${s.y * 100}%`; };
    const up = () => { box.removeEventListener('pointermove', move); box.removeEventListener('pointerup', up); };
    box.addEventListener('pointermove', move); box.addEventListener('pointerup', up);
  });
}
$('page').addEventListener('click', e => {
  if (!sigCanvas) { showSpots(); return; }
  const r = $('page').getBoundingClientRect(), w = +$('size').value / 100;
  const ratio = sigCanvas.height / sigCanvas.width, h = w * ratio * r.width / r.height;
  // The tap is where the middle of the signature goes.
  spots.push({ page: pageNo, x: (e.clientX - r.left) / r.width - w / 2, y: (e.clientY - r.top) / r.height - h / 2, w });
  showSpots();
});
$('date').addEventListener('change', showSpots);
$('prev').addEventListener('click', () => { if (pdf && pageNo > 1) { pageNo--; showPage(); } });
$('next').addEventListener('click', () => { if (pdf && pageNo < pdf.numPages) { pageNo++; showPage(); } });
addEventListener('resize', () => { clearTimeout(showPage.t); showPage.t = setTimeout(showPage, 200); });

$('files').addEventListener('change', async () => {
  const f = $('files').files[0]; spots = []; $('out').textContent = '';
  try { pdf?.loadingTask?.destroy?.(); } catch { /* closed */ }
  pdf = null; viewport = null;
  if (!f) return;
  try { pdf = await openPdfJs(f); } catch (e) { $('info').textContent = e.message; return; }
  $('info').textContent = `${pdf.numPages} ${pdf.numPages === 1 ? 'page' : 'pages'}, ${formatBytes(f.size)}`;
  // Forms usually want the signature on the last page.
  pageNo = pdf.numPages; $('stagehint').hidden = true; $('view').hidden = false;
  showPage();
});

const today = () => new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
$('go').addEventListener('click', async () => {
  const out = $('out'), f = $('files').files[0]; out.textContent = '';
  if (!f || !pdf) { out.textContent = 'Choose a PDF first.'; return; }
  if (!sigCanvas) { out.textContent = 'Make your signature first.'; return; }
  if (!spots.length) { out.textContent = 'Tap the page where your signature goes first.'; return; }
  const go = $('go'); go.disabled = true;
  const li = out.appendChild(el('li', { textContent: 'Signing...' }));
  try {
    const ratio = sigCanvas.height / sigCanvas.width, placed = [];
    for (const s of spots) {
      // Screen corners to PDF points through the page's own viewport, so rotated and cropped pages come out right.
      const page = await pdf.getPage(s.page), vp = page.getViewport({ scale: 1 });
      const w = s.w * vp.width, h = w * ratio, left = s.x * vp.width, bottom = s.y * vp.height + h;
      const [x, y] = vp.convertToPdfPoint(left, bottom);
      // A page turned clockwise for showing gets the signature turned the other way inside, so it reads upright.
      placed.push({ page: s.page - 1, x, y, w, h, rotation: vp.rotation });
    }
    const png = new Uint8Array(await (await new Promise(r => sigCanvas.toBlob(r, 'image/png'))).arrayBuffer());
    const bytes = await signPdf(await f.arrayBuffer(), png, placed, { date: $('date').checked ? today() : '', color: ink() });
    const blob = new Blob([bytes], { type: 'application/pdf' });
    resultItem(li, blob, `${f.name.replace(/\.pdf$/i, '')}-signed.pdf`, `${formatBytes(blob.size)}, signed in ${spots.length} ${spots.length === 1 ? 'place' : 'places'}`);
    track('sign_pdf', { how: sig, places: spots.length, date: $('date').checked ? 1 : 0 });
  } catch (e) { li.textContent = e.message; }
  go.disabled = false;
});
refresh();
