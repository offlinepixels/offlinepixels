// Wires the crop-image page: one row per picked image with a Crop tick box. Dragging the box (corners, edges, or the whole box) or typing numbers crops the selected image and every ticked one the same way; each image keeps the crop it was given.
import { track } from '../lib/track.js';
import { addZoom } from '../lib/addZoom.js';
import { loadImage } from '../lib/loadImage.js';
import { drawCropPreview } from '../lib/drawCropPreview.js';
import { cropImageToBlob } from '../lib/cropImageToBlob.js';
import { outputType } from '../lib/outputType.js';
import { extForType } from '../lib/extForType.js';
import { renameExt } from '../lib/renameExt.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';
import { sizeChange } from '../lib/sizeChange.js';
import { newCanvas } from '../lib/newCanvas.js';
import { fitSize } from '../lib/fitSize.js';
import { cropHandleAt } from '../lib/cropHandleAt.js';
import { dragCrop } from '../lib/dragCrop.js';
import { scaleCrop } from '../lib/scaleCrop.js';
import { cropPresets } from '../lib/cropPresets.js';

const $ = id => document.getElementById(id), cv = $('preview'), F = ['x', 'y', 'w', 'h'];
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const CURSOR = { n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize', nw: 'nwse-resize', se: 'nwse-resize', ne: 'nesw-resize', sw: 'nesw-resize', move: 'move' };
let rows = [], sel = null, drag, scan = 0, timer, sizing = 0;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.round(v)));
// An image with no crop (null) is left out; the box then shows the whole picture.
const rectOf = r => r.rect || { x: 0, y: 0, w: r.img.naturalWidth, h: r.img.naturalHeight };
const cut = r => r.rect && (r.rect.w !== r.img.naturalWidth || r.rect.h !== r.img.naturalHeight);
// Round shapes need a format that keeps see-through corners: WebP stays WebP, everything else becomes PNG.
const shape = () => $('shape').value;
const typeFor = f => { const t = outputType(f, ''); return shape() === 'rect' || /png|webp/.test(t) ? t : 'image/png'; };
function ratio() { const [a, b] = $('ratio').value.split('/'); return a ? a / b : 0; }
// How far from a line still counts as grabbing it: about 16 screen pixels, wider for a finger.
const tol = e => (e.pointerType === 'touch' ? 26 : 16) * sel.img.naturalWidth / cv.getBoundingClientRect().width;
function toImg(e) {
  const b = cv.getBoundingClientRect();
  return { x: (e.clientX - b.left) * sel.img.naturalWidth / b.width, y: (e.clientY - b.top) * sel.img.naturalHeight / b.height };
}

// One row per image: thumbnail, name, old and new size, file size, and a Crop tick box.
function makeRow(file, img) {
  const r = { file, img, rect: null, size: null };
  const thumb = newCanvas(...Object.values(fitSize(img.naturalWidth, img.naturalHeight, { maxW: 56, maxH: 56 })), img);
  const dims = el('span', { className: 'rdims' }), weight = el('span', { className: 'rsize' });
  r.tick = el('input', { type: 'checkbox', checked: true });
  r.li = el('li', { className: 'rrow' }, thumb, el('span', { className: 'rinfo' }, el('b', { textContent: file.name }), dims, weight), el('label', { className: 'rown' }, r.tick, ' Crop'));
  r.show = () => {
    const a = rectOf(r);
    dims.textContent = cut(r) ? `${img.naturalWidth}x${img.naturalHeight} to ${a.w}x${a.h}` : `${img.naturalWidth}x${img.naturalHeight}, not cropped`;
    weight.replaceChildren(...(r.size && cut(r) ? [sizeChange(file.size, r.size)] : []));
    r.li.classList.toggle('picked', r.tick.checked);
  };
  r.tick.onchange = () => { r.show(); syncAll(); if (r.tick.checked) select(r); };
  r.li.addEventListener('click', e => { if (!e.target.closest('input, label')) select(r); });
  return r;
}
const syncAll = () => { const n = rows.filter(r => r.tick.checked).length; $('tickall').checked = n === rows.length; $('tickall').indeterminate = n > 0 && n < rows.length; };
$('tickall').addEventListener('change', () => { for (const r of rows) { r.tick.checked = $('tickall').checked; r.show(); } syncAll(); });

function draw() {
  if (!sel) return;
  drawCropPreview(cv, sel.img, rectOf(sel), 10 * cv.width / (cv.getBoundingClientRect().width || cv.width), shape());
  const a = rectOf(sel);
  F.forEach(k => { $(k).value = a[k]; });
  $('cropinfo').textContent = rows.length > 1 ? `Editing image ${rows.indexOf(sel) + 1} of ${rows.length}: ${sel.file.name}` : '';
}
// Zoom: pinch, buttons, or Ctrl + scroll. Zoomed in, a drag on the crop box edits it and a drag outside it moves the picture. The preview is redrawn sharper as it zooms.
let detail = 720;
const ownsDrag = e => !!sel && (zoom.scale() === 1 || (sel.rect && !!cropHandleAt(sel.rect, toImg(e), tol(e))));
const zoom = addZoom(cv, { owns: ownsDrag, onDetail: z => { const d = Math.min(4000, Math.round(720 * z)); if (d !== detail) { detail = d; if (sel) select(sel, true); } } });
cv.hidden = false; zoom.box.hidden = true;
function select(r, keepZoom) {
  if (r !== sel && !keepZoom) zoom.reset();
  sel = r;
  for (const x of rows) x.li.classList.toggle('on', x === r);
  zoom.box.hidden = !r;
  if (!r) return;
  const s = Math.min(1, detail / r.img.naturalWidth);
  cv.width = Math.round(r.img.naturalWidth * s); cv.height = Math.round(r.img.naturalHeight * s);
  draw();
}

// Crops the selected image, and every ticked image the same way (scaled to its own size).
// With an aspect ratio picked, the other side follows the one given (keep) and the box shrinks to stay inside the image.
function setRect(want, keep = 'w') {
  const W = sel.img.naturalWidth, H = sel.img.naturalHeight, x = clamp(want.x, 0, W - 1), y = clamp(want.y, 0, H - 1), r = ratio();
  let { w, h } = want;
  if (r) {
    if (keep === 'h') w = h * r; else h = w / r;
    const k = Math.min(1, (W - x) / w, (H - y) / h); w *= k; h *= k;
  }
  sel.rect = { x, y, w: clamp(w, 1, W - x), h: clamp(h, 1, H - y) };
  if (sel.tick.checked) for (const r of rows) if (r !== sel && r.tick.checked) r.rect = scaleCrop(sel.rect, W, H, r.img.naturalWidth, r.img.naturalHeight, ratio());
  for (const r of rows) { r.size = null; r.show(); }
  draw();
  sizeSoon();
}

// A moment after the last change, the real file sizes of the cropped images, one at a time.
function sizeSoon() {
  clearTimeout(timer);
  timer = setTimeout(async () => {
    const me = ++sizing;
    for (const r of rows.filter(cut).slice(0, 24)) {
      const blob = await cropImageToBlob(r.img, typeFor(r.file), 0.92, r.rect, shape()).catch(() => null);
      if (me !== sizing) return;
      r.size = blob?.size || null; r.show();
    }
  }, 400);
}

$('file').addEventListener('change', async () => {
  const me = ++scan, list = $('rlist');
  $('out').textContent = ''; rows = []; list.textContent = '';
  for (const file of $('file').files) {
    const img = await loadImage(file).catch(() => null);
    if (me !== scan) return;
    if (!img) continue;
    const r = makeRow(file, img); rows.push(r); list.append(r.li); r.show();
  }
  $('rwrap').hidden = rows.length < 2; $('allhead').hidden = rows.length < 2; syncAll();
  if (!rows.length && $('file').files.length) $('out').textContent = 'Could not read that image.';
  select(rows[0] || null);
});
F.forEach(k => $(k).addEventListener('input', () => sel && $(k).value !== '' && setRect({ ...rectOf(sel), [k]: +$(k).value }, k === 'h' ? 'h' : 'w')));
// Picking a ratio turns the current box into the largest box of that shape that fits inside it, around the same center.
function applyRatio() {
  const r = ratio(), a = sel && rectOf(sel);
  if (!a || !r) { draw(); sizeSoon(); return; }
  const w = Math.min(a.w, a.h * r), h = w / r;
  setRect({ x: a.x + (a.w - w) / 2, y: a.y + (a.h - h) / 2, w, h });
}
// Shape tiles: each is drawn to scale and lists where that shape is used. Picking one sets the ratio (and the circle tile the shape).
const tiles = cropPresets.map(p => {
  const [a, b] = p.ratio ? p.ratio.split('/').map(Number) : [4, 3], k = 40 / Math.max(a, b);
  const pic = el('span', { className: 'rshape' + (p.shape === 'circle' ? ' round' : p.ratio ? '' : ' free') });
  pic.style.width = `${Math.max(8, a * k)}px`; pic.style.height = `${Math.max(6, b * k)}px`;
  const btn = el('button', { type: 'button', className: 'rtile' }, el('span', { className: 'rpic' }, pic), el('b', { textContent: p.name }), el('small', { textContent: p.uses }));
  btn.onclick = () => {
    $('ratio').value = p.ratio;
    if (p.shape) $('shape').value = p.shape;
    else if (shape() === 'circle') $('shape').value = 'rect';
    markTiles(); applyRatio();
    drawer.close();
    track('crop_ratio', { ratio: p.name, shape: shape() });
  };
  $('ratiotiles').append(btn);
  return { p, btn };
});
// The button in the form shows the current choice; the tiles live in a side drawer that slides out when it is tapped.
const drawer = $('ratiodrawer');
function markTiles() {
  const circle = shape() === 'circle';
  let on = tiles[0];
  for (const t of tiles) {
    const pressed = t.p.ratio === $('ratio').value && (t.p.shape === 'circle') === circle;
    t.btn.setAttribute('aria-pressed', pressed);
    if (pressed) on = t;
  }
  $('ratiobtn').replaceChildren(on.btn.querySelector('.rpic').cloneNode(true), el('span', { className: 'rtlabel', textContent: on.p.ratio ? on.p.name : 'Aspect ratio' }));
  $('ratiobtn').setAttribute('aria-label', `Aspect ratio: ${on.p.name}. Open the list`);
}
// A pull tab on the right edge of the screen: tap it, or drag it to the left, and the drawer slides out.
const tab = $('ratiobtn'), open = () => { if (!drawer.open) { drawer.showModal(); drawer.querySelector('[aria-pressed=true]')?.focus(); } };
let pullX = null;
tab.onclick = () => { if (!drawer.open) track('ratio_drawer_open', { how: 'tap' }); open(); };
tab.addEventListener('pointerdown', e => { pullX = e.clientX; });
tab.addEventListener('pointermove', e => { if (pullX !== null && pullX - e.clientX > 24) { pullX = null; track('ratio_drawer_open', { how: 'drag' }); open(); } });
addEventListener('pointerup', () => { pullX = null; });
// The tab shows only while the crop tool is on screen, so it does not follow you into the reading below.
new IntersectionObserver(([e]) => tab.classList.toggle('away', !e.isIntersecting)).observe(document.querySelector('main.tool .box'));
drawer.querySelector('.drawerclose').onclick = () => drawer.close();
// A tap on the dimmed page beside the drawer closes it.
drawer.addEventListener('click', e => { if (e.target === drawer) drawer.close(); });
markTiles();
$('shape').addEventListener('change', () => {
  if (shape() === 'circle' && ratio() !== 1) $('ratio').value = '1/1';
  markTiles(); applyRatio();
});

cv.addEventListener('pointerdown', e => {
  if (!sel || !ownsDrag(e)) return;
  const p = toImg(e), part = sel.rect ? cropHandleAt(sel.rect, p, tol(e)) : null;
  drag = { p, part: part || 'new', r0: { ...rectOf(sel) } };
  cv.setPointerCapture(e.pointerId);
});
cv.addEventListener('pointermove', e => {
  if (!sel) return;
  const p = toImg(e);
  if (drag && zoom.pinching()) { drag = null; return; } // a second finger means a pinch
  if (!drag) { cv.style.cursor = (sel.rect && CURSOR[cropHandleAt(sel.rect, p, tol(e))]) || 'crosshair'; return; }
  const W = sel.img.naturalWidth, H = sel.img.naturalHeight, r = ratio();
  if (drag.part !== 'new') { setRect(dragCrop(drag.r0, drag.part, p.x - drag.p.x, p.y - drag.p.y, r, W, H), drag.part === 'n' || drag.part === 's' ? 'h' : 'w'); return; }
  // Outside the box: draw a new one from where the drag started.
  let w = p.x - drag.p.x, h = p.y - drag.p.y;
  if (Math.abs(w) < 2 && Math.abs(h) < 2) return;
  if (r) h = (h < 0 ? -1 : 1) * Math.abs(w) / r;
  setRect({ x: Math.min(drag.p.x, drag.p.x + w), y: Math.min(drag.p.y, drag.p.y + h), w: Math.abs(w), h: Math.abs(h) });
});
const stop = () => { drag = null; };
cv.addEventListener('pointerup', stop); cv.addEventListener('pointercancel', stop);
addEventListener('resize', draw);

$('go').addEventListener('click', async () => {
  const out = $('out'), todo = rows.filter(cut);
  out.textContent = '';
  if (!todo.length) { out.textContent = rows.length ? 'Drag the box on the preview (or type a size) to choose the area to keep first.' : 'Choose some images first.'; return; }
  for (const r of todo) {
    const li = document.createElement('li'); out.append(li);
    try {
      const type = typeFor(r.file), a = r.rect;
      const blob = await cropImageToBlob(r.img, type, 0.92, a, shape());
      resultItem(li, blob, renameExt(r.file.name, extForType(type)), `${r.img.naturalWidth}x${r.img.naturalHeight} to ${a.w}x${a.h}, ${formatBytes(blob.size)}`, { from: r.file.size });
    } catch (e) { li.textContent = e.message; }
  }
  addDownloadAll(out, 'cropped-images.zip');
});
