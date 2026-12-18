// Wires the Collage maker: 2 to 9 photos laid out live in a grid, one big, side by side, or stacked; drag inside a photo to frame it, tap two to swap them, then save.
import { drawCollage } from '../lib/drawCollage.js';
import { collageCells } from '../lib/collageCells.js';
import { loadImage } from '../lib/loadImage.js';
import { canvasToBlob } from '../lib/canvasToBlob.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';
import { track } from '../lib/track.js';

const $ = id => document.getElementById(id);
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const MAX = 9, PREVIEW = 900;
const canvas = $('canvas'), input = $('files');
let items = [], layout = 'grid', picked = -1, run = 0;

const bg = () => $('bg').value === 'own' ? $('color').value : $('bg').value;
// See-through needs a format that keeps it; JPG would turn it white.
const format = () => bg() === 'clear' && $('format').value === 'image/jpeg' ? 'image/png' : $('format').value;
function size(long) {
  const [rw, rh] = $('shape').value.split(':').map(Number);
  return rw >= rh ? { W: long, H: Math.round(long * rh / rw) } : { W: Math.round(long * rw / rh), H: long };
}
const opts = long => ({ ...size(long), layout, gap: +$('gap').value / 100, radius: +$('radius').value / 100, bg: bg(), focus: items.map(i => i.focus) });
const imgs = () => items.map(i => i.img);
const cellsNow = () => { const o = opts(PREVIEW); return collageCells(items.length, layout, o.W, o.H, Math.round(Math.min(o.W, o.H) * o.gap)); };

function render() {
  if (items.length < 1) return;
  drawCollage(canvas, imgs(), opts(PREVIEW));
  const c = cellsNow()[picked];
  if (c) {
    // The photo waiting to be swapped gets an outline in the preview only.
    const ctx = canvas.getContext('2d'), w = Math.max(3, PREVIEW / 150);
    ctx.lineWidth = w; ctx.strokeStyle = '#fff'; ctx.setLineDash([w * 3, w * 2]);
    ctx.strokeRect(c.x + w / 2, c.y + w / 2, c.w - w, c.h - w);
  }
}
function changed() {
  $('gapout').textContent = $('gap').value; $('radiusout').textContent = $('radius').value;
  $('colorrow').hidden = $('bg').value !== 'own';
  $('format').querySelector('[value="image/jpeg"]').textContent = bg() === 'clear' ? 'JPG (saved as PNG to keep see-through)' : 'JPG';
  render(); showSize();
}
for (const id of ['shape', 'gap', 'radius', 'bg', 'color', 'long', 'format']) $(id).addEventListener('input', changed);
for (const b of document.querySelectorAll('[data-layout]')) b.addEventListener('click', () => {
  layout = b.dataset.layout;
  document.querySelectorAll('[data-layout]').forEach(x => x.setAttribute('aria-pressed', x === b));
  render(); showSize();
});
$('shuffle').addEventListener('click', () => {
  for (let i = items.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [items[i], items[j]] = [items[j], items[i]]; }
  picked = -1; render(); showSize();
});

function note(text) { $('note').textContent = text; $('note').hidden = !text; }
input.addEventListener('change', async () => {
  const me = ++run, files = [...input.files].slice(0, MAX);
  $('out').textContent = ''; picked = -1;
  if (!files.length) return;
  $('info').textContent = 'Reading photos...';
  const read = await Promise.all(files.map(f => loadImage(f).then(img => ({ img, focus: { x: 0.5, y: 0.5 } }), () => null)));
  if (me !== run) return;
  items = read.filter(Boolean);
  const skipped = files.length - items.length;
  $('info').textContent = `${items.length} ${items.length === 1 ? 'photo' : 'photos'}${skipped ? `, ${skipped} could not be read` : ''}`;
  note(input.files.length > MAX ? `A collage holds up to ${MAX} photos, so the first ${MAX} are used.` : items.length === 1 ? 'Add at least one more photo to make a collage.' : '');
  const on = items.length > 0;
  $('stagehint').hidden = on; $('view').hidden = !on; $('layoutbar').hidden = !on;
  changed();
});

// Drag inside a photo to move its crop; a tap picks a photo, and a tap on another one swaps them.
let drag = null;
const point = e => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * canvas.width, y: (e.clientY - r.top) / r.height * canvas.height }; };
const cellAt = p => cellsNow().findIndex(c => p.x >= c.x && p.x <= c.x + c.w && p.y >= c.y && p.y <= c.y + c.h);
canvas.addEventListener('pointerdown', e => {
  const p = point(e), i = cellAt(p);
  if (i < 0) return;
  canvas.setPointerCapture(e.pointerId);
  drag = { i, start: p, last: p, moved: false };
});
canvas.addEventListener('pointermove', e => {
  if (!drag) return;
  const p = point(e), it = items[drag.i], c = cellsNow()[drag.i];
  if (!drag.moved && Math.hypot(p.x - drag.start.x, p.y - drag.start.y) < 6) return;
  drag.moved = true;
  const iw = it.img.naturalWidth, ih = it.img.naturalHeight, s = Math.max(c.w / iw, c.h / ih);
  // Keep the focus where it still moves the picture, so dragging back answers at once.
  const hx = c.w / s / iw / 2, hy = c.h / s / ih / 2;
  it.focus = {
    x: Math.min(1 - hx, Math.max(hx, it.focus.x - (p.x - drag.last.x) / (s * iw))),
    y: Math.min(1 - hy, Math.max(hy, it.focus.y - (p.y - drag.last.y) / (s * ih))),
  };
  drag.last = p; render();
});
for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, () => {
  if (!drag) return;
  const { i, moved } = drag; drag = null;
  if (moved) { changed(); return; }
  if (picked < 0) picked = i;
  else { if (picked !== i) [items[picked], items[i]] = [items[i], items[picked]]; picked = -1; }
  changed();
});

// The saved collage is drawn fresh at full size, without the swap outline.
function canvasFor() { const c = document.createElement('canvas'); drawCollage(c, imgs(), opts(+$('long').value)); return c; }
// The real file size of the collage, worked out a moment after the last change (the shared size line compares with one photo, which means nothing here).
const sizeLine = Object.assign(document.createElement('div'), { className: 'weight livesize', hidden: true });
sizeLine.setAttribute('aria-live', 'polite');
$('go').before(sizeLine);
let sizeTimer, sizeRun = 0;
function showSize() {
  clearTimeout(sizeTimer);
  sizeLine.hidden = items.length < 2;
  if (sizeLine.hidden) return;
  sizeLine.textContent = 'Working out the file size...';
  sizeTimer = setTimeout(async () => {
    const me = ++sizeRun, blob = await canvasToBlob(canvasFor(), format(), 0.9).catch(() => null);
    if (me === sizeRun) sizeLine.textContent = blob ? `Collage file size: ${formatBytes(blob.size)}` : '';
  }, 500);
}

$('go').addEventListener('click', async () => {
  const out = $('out'); out.textContent = '';
  if (items.length < 2) { out.textContent = 'Choose at least 2 photos first.'; return; }
  const go = $('go'); go.disabled = true;
  const li = out.appendChild(document.createElement('li')); li.textContent = 'Making the collage...';
  try {
    const c = canvasFor(), blob = await canvasToBlob(c, format(), 0.9), [rw, rh] = $('shape').value.split(':');
    resultItem(li, blob, `collage-${rw}x${rh}.${EXT[format()]}`, `${c.width} x ${c.height}, ${items.length} photos, ${formatBytes(blob.size)}`);
    track('collage_maker', { layout, shape: $('shape').value, count: items.length });
  } catch (e) { li.textContent = e.message; }
  go.disabled = false;
});
