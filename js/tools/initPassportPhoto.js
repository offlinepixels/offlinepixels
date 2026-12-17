// Wires the passport photo maker: frame the head against guide lines for the chosen document, then save the photo at 300 DPI (under a file size limit when a form sets one) and a print sheet full of copies with cut lines.
import { loadImage } from '../lib/loadImage.js';
import { PASSPORT_SIZES } from '../lib/passportSizes.js';
import { drawPassport } from '../lib/drawPassport.js';
import { drawPrintSheet } from '../lib/drawPrintSheet.js';
import { jpegUnder } from '../lib/jpegUnder.js';
import { setJpegDpi } from '../lib/setJpegDpi.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const busy = text => [el('span', { className: 'spin', ariaHidden: 'true' }), text];
const DPI = 300, EDIT = 640; // editor height in canvas pixels
const PAPERS = {
  '4x6': { w: 101.6, h: 152.4, name: '4 x 6 in photo paper' },
  '10x15': { w: 100, h: 150, name: '10 x 15 cm photo paper' },
  '5x7': { w: 127, h: 177.8, name: '5 x 7 in photo paper' },
  a4: { w: 210, h: 297, name: 'A4 paper' },
  letter: { w: 215.9, h: 279.4, name: 'Letter paper' },
};
let img = null, view = null, fitSpan = 1, made = null, timer, run = 0;

$('doc').replaceChildren(...PASSPORT_SIZES.map(s => el('option', { value: s.id, textContent: `${s.name}, ${s.label || `${s.w} x ${s.h} mm`}` })), el('option', { value: 'custom', textContent: 'My own size (mm)' }));

// The chosen size in millimeters, with the head height it asks for (own sizes use the usual 70 to 80 percent of the height).
function doc() {
  if ($('doc').value !== 'custom') return PASSPORT_SIZES.find(s => s.id === $('doc').value);
  const w = Math.min(200, Math.max(10, +$('cw').value || 35)), h = Math.min(200, Math.max(10, +$('ch').value || 45));
  return { id: 'custom', name: 'Your size', w, h, head: [h * 0.7, h * 0.8] };
}
const pxW = d => Math.round(d.w / 25.4 * DPI), pxH = d => Math.round(d.h / 25.4 * DPI);
const sizeText = d => d.label || `${d.w} x ${d.h} mm`;
// Where the guides go, in millimeters from the top: the top of the head, and the band the chin should end in.
const guides = d => { const mid = (d.head[0] + d.head[1]) / 2, top = (d.h - mid) * 0.36; return { top, chin: [top + d.head[0], top + d.head[1]], mid }; };

// Starts the framing over: the frame covers as much of the photo as it can, centered.
function fresh() {
  const d = doc(), iw = img.naturalWidth, ih = img.naturalHeight;
  fitSpan = Math.min(ih, iw * d.h / d.w);
  view = { x: iw / 2, y: ih / 2, span: fitSpan, turn: 0 };
  $('zoom').value = 100; $('turn').value = 0; $('turnval').textContent = '0°'; for (const b of $('turnnums').children) b.classList.toggle('on', b.dataset.v === '0');
}

// The editor: the photo as it will be saved, with the head guides drawn over it.
function render() {
  if (!img) return;
  const d = doc(), c = $('pp'), h = EDIT, w = Math.round(EDIT * d.w / d.h);
  c.width = w; c.height = h;
  const ctx = c.getContext('2d'); ctx.drawImage(drawPassport(img, view, w, h), 0, 0);
  const k = h / d.h, g = guides(d), line = Math.max(1.5, h / 320);
  const across = (y, color, dash) => { ctx.setLineDash(dash ? [line * 4, line * 3] : []); ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.lineWidth = line * 3; ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.stroke(); ctx.lineWidth = line; ctx.strokeStyle = color; ctx.stroke(); };
  // The chin band.
  ctx.fillStyle = 'rgba(61,220,132,.1)'; ctx.fillRect(0, g.chin[0] * k, w, (g.chin[1] - g.chin[0]) * k);
  across(g.chin[0] * k, '#3ddc84'); across(g.chin[1] * k, '#3ddc84');
  across(g.top * k, '#ffffff');
  // The face outline and the middle line, as a shape to match.
  ctx.setLineDash([line * 4, line * 3]); ctx.lineWidth = line; ctx.strokeStyle = 'rgba(255,255,255,.85)';
  ctx.beginPath(); ctx.ellipse(w / 2, (g.top + g.mid / 2) * k, g.mid * 0.36 * k, g.mid / 2 * k, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h); ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.stroke(); ctx.setLineDash([]);
  const f = Math.max(12, h / 34); ctx.font = `700 ${f}px system-ui, sans-serif`; ctx.textBaseline = 'bottom'; ctx.lineWidth = f / 4; ctx.strokeStyle = 'rgba(0,0,0,.7)';
  const say = (t, y) => { ctx.strokeText(t, line * 4, y); ctx.fillStyle = '#fff'; ctx.fillText(t, line * 4, y); };
  say('Top of hair', g.top * k - line * 2); say('Chin', g.chin[0] * k - line * 2);
  $('ppsize').textContent = `${sizeText(d)}: head ${d.head[0]} to ${d.head[1]} mm from chin to top of hair.`;
  soon();
}

// Dragging moves the photo (turned the same way as the photo, so it follows the finger); two fingers or the wheel zoom.
const pts = new Map();
let pinch = null;
const unit = () => view.span / $('pp').clientHeight;
function shift(dx, dy) {
  const a = view.turn * Math.PI / 180, s = unit();
  view.x -= (dx * Math.cos(a) + dy * Math.sin(a)) * s; view.y -= (-dx * Math.sin(a) + dy * Math.cos(a)) * s;
  render();
}
function zoomTo(span) {
  view.span = Math.min(fitSpan * 2, Math.max(fitSpan / 8, span));
  $('zoom').value = Math.round(fitSpan / view.span * 100);
  render();
}
$('pp').addEventListener('pointerdown', e => { if (!img) return; $('pp').setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), span: view.span }; } });
$('pp').addEventListener('pointermove', e => {
  const last = pts.get(e.pointerId); if (!last) return;
  pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (pts.size === 2 && pinch) { const [a, b] = [...pts.values()]; zoomTo(pinch.span * pinch.d / Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1]))); return; }
  shift(e.clientX - last[0], e.clientY - last[1]);
});
for (const t of ['pointerup', 'pointercancel']) $('pp').addEventListener(t, e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; });
$('pp').addEventListener('wheel', e => { if (!img) return; e.preventDefault(); zoomTo(view.span * Math.exp(e.deltaY * 0.0015)); }, { passive: false });
$('pp').addEventListener('keydown', e => {
  const d = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, -6], ArrowDown: [0, 6] }[e.key];
  if (d) { e.preventDefault(); shift(d[0], d[1]); }
  if (e.key === '+' || e.key === '=') zoomTo(view.span / 1.05);
  if (e.key === '-') zoomTo(view.span * 1.05);
});
$('zoom').addEventListener('input', () => { if (img) zoomTo(fitSpan * 100 / +$('zoom').value); });
// Straighten snaps to the numbered marks when close, most of all to 0 in the middle, so level is easy to find again.
function setTurn(v) {
  const snap = Math.abs(v) < 1 ? 0 : Math.abs(v - Math.round(v / 5) * 5) < 0.6 ? Math.round(v / 5) * 5 : v;
  $('turn').value = snap; $('turnval').textContent = `${snap > 0 ? '+' : ''}${snap}°`;
  for (const b of $('turnnums').children) b.classList.toggle('on', +b.dataset.v === snap);
  if (img) { view.turn = snap; render(); }
}
$('turn').addEventListener('input', () => setTurn(+$('turn').value));
$('turnnums').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setTurn(+b.dataset.v); });
$('reset').addEventListener('click', () => { if (img) { fresh(); render(); } });
$('doc').addEventListener('input', () => {
  $('customrow').hidden = $('doc').value !== 'custom';
  if (img) { const keep = view.span / fitSpan; const t = view.turn, x = view.x, y = view.y; fresh(); Object.assign(view, { x, y, turn: t, span: fitSpan * keep }); $('zoom').value = Math.round(100 / keep); setTurn(t); }
});
for (const id of ['cw', 'ch']) $(id).addEventListener('input', () => { if (img) { fresh(); render(); } });
for (const id of ['paper', 'maxkb']) $(id).addEventListener('input', () => soon());

// Both files are made in the background after each change, so their sizes show and the downloads are instant.
const key = () => JSON.stringify([view, doc(), $('paper').value, $('maxkb').value]);
async function makeBoth() {
  const k = key();
  if (made && made.key === k) return made;
  const d = doc(), photo = drawPassport(img, view, pxW(d), pxH(d)), limit = +$('maxkb').value * 1024;
  const fit = await jpegUnder(photo, limit ? limit - 64 : 0);
  const photoBlob = setJpegDpi(new Uint8Array(await fit.blob.arrayBuffer()), DPI);
  const p = PAPERS[$('paper').value], sheet = drawPrintSheet(photo, d.w, d.h, p.w, p.h, DPI);
  const sheetFit = await jpegUnder(sheet.canvas, 0, 0.92);
  const sheetBlob = setJpegDpi(new Uint8Array(await sheetFit.blob.arrayBuffer()), DPI);
  const preview = $('sheet'), s = Math.min(1, 420 / Math.max(sheet.canvas.width, sheet.canvas.height));
  preview.width = Math.round(sheet.canvas.width * s); preview.height = Math.round(sheet.canvas.height * s);
  preview.getContext('2d').drawImage(sheet.canvas, 0, 0, preview.width, preview.height);
  made = { key: k, d, p, photoBlob, sheetBlob, count: sheet.count, fits: fit.fits, limit };
  return made;
}
function soon() {
  clearTimeout(timer); const mine = ++run;
  $('ppsum').replaceChildren(...busy('Working out the file sizes...'));
  timer = setTimeout(async () => {
    try {
      const m = await makeBoth(); if (mine !== run) return;
      $('ppsum').replaceChildren(summary(m));
    } catch (e) { if (mine === run) $('ppsum').textContent = e.message; }
  }, 350);
}
const summary = m => `Photo: ${pxW(m.d)} x ${pxH(m.d)} pixels, ${sizeText(m.d)} at ${DPI} DPI, ${formatBytes(m.photoBlob.size)}${m.limit ? (m.fits ? ` (under ${m.limit / 1024} KB)` : `. Too big for ${m.limit / 1024} KB even at low quality; pick a larger limit`) : ''}. Print sheet: ${m.count} ${m.count === 1 ? 'copy' : 'copies'} on ${m.p.name}, ${formatBytes(m.sheetBlob.size)}.`;

$('files').addEventListener('change', async () => {
  const file = $('files').files[0];
  $('out').textContent = ''; made = null;
  if (!file) { img = null; $('stagehint').hidden = false; $('ppview').hidden = true; return; }
  try { img = await loadImage(file); } catch (e) { img = null; $('info').textContent = e.message; return; }
  $('info').textContent = `${img.naturalWidth} x ${img.naturalHeight}, ${formatBytes(file.size)}`;
  $('stagehint').hidden = true; $('ppview').hidden = false;
  fresh(); render();
});

$('go').addEventListener('click', async () => {
  const out = $('out'); out.textContent = '';
  if (!img) { out.textContent = 'Choose a photo first.'; return; }
  clearTimeout(timer); run++;
  const go = $('go'), label = go.innerHTML; go.disabled = true; go.replaceChildren(...busy('Making...'));
  try {
    const m = await makeBoth(), size = m.d.label ? m.d.label.replace(/ /g, '') : `${m.d.w}x${m.d.h}mm`, tag = m.d.id === 'custom' ? size : `${m.d.id}-${size}`;
    resultItem(out.appendChild(el('li')), m.photoBlob, `passport-photo-${tag}.jpg`, `${pxW(m.d)} x ${pxH(m.d)}, ${sizeText(m.d)} at ${DPI} DPI, ${formatBytes(m.photoBlob.size)}`);
    resultItem(out.appendChild(el('li')), m.sheetBlob, `passport-photos-${m.count}-on-${$('paper').value}.jpg`, `${m.count} copies on ${m.p.name} at ${DPI} DPI, print at actual size, ${formatBytes(m.sheetBlob.size)}`);
    $('ppsum').replaceChildren(summary(m));
    addDownloadAll(out, `passport-photos-${tag}.zip`);
    out.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  } catch (e) { out.textContent = e.message; }
  go.innerHTML = label; go.disabled = false;
});
