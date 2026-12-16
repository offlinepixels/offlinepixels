// Wires the rotate-image page: one row per picked image with a Rotate tick box and a thumbnail that turns as the settings change. The settings apply to the selected image and every ticked one; each image keeps the turn it was given.
import { loadImage } from '../lib/loadImage.js';
import { rotateImageToBlob } from '../lib/rotateImageToBlob.js';
import { outputType } from '../lib/outputType.js';
import { extForType } from '../lib/extForType.js';
import { renameExt } from '../lib/renameExt.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';
import { sizeChange } from '../lib/sizeChange.js';
import { newCanvas } from '../lib/newCanvas.js';
import { fitSize } from '../lib/fitSize.js';
import { turnThumb } from '../lib/turnThumb.js';
import { readQuality } from '../lib/readQuality.js';
import { addZoom } from '../lib/addZoom.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const DEG = { 0: 'not turned', 90: 'turned right', 180: 'upside down', 270: 'turned left' };
const current = () => ({ deg: +$('deg').value, flipH: $('flipH').checked, flipV: $('flipV').checked });
const changes = t => t.deg || t.flipH || t.flipV;
const said = t => [DEG[t.deg], t.flipH && 'mirrored', t.flipV && 'flipped'].filter(Boolean).join(', ');
let rows = [], sel = null, scan = 0, timer, sizing = 0;

function makeRow(file, img) {
  const r = { file, img, t: current(), size: null };
  r.thumb = newCanvas(...Object.values(fitSize(img.naturalWidth, img.naturalHeight, { maxW: 112, maxH: 112 })), img);
  const dims = el('span', { className: 'rdims' }), weight = el('span', { className: 'rsize' });
  r.tick = el('input', { type: 'checkbox', checked: true });
  r.li = el('li', { className: 'rrow' }, el('span', { className: 'rthumb' }, r.thumb), el('span', { className: 'rinfo' }, el('b', { textContent: file.name }), dims, weight), el('label', { className: 'rown' }, r.tick, ' Rotate'));
  r.show = () => {
    dims.textContent = changes(r.t) ? said(r.t) : 'left as it is';
    weight.replaceChildren(...(r.size && changes(r.t) ? [sizeChange(file.size, r.size)] : []));
    r.li.classList.toggle('picked', r.tick.checked);
    turnThumb(r.thumb, r.t.deg, r.t.flipH, r.t.flipV);
  };
  r.tick.onchange = () => { r.show(); syncAll(); if (r.tick.checked) select(r); };
  r.li.addEventListener('click', e => { if (!e.target.closest('input, label')) select(r); });
  return r;
}
const syncAll = () => { const n = rows.filter(r => r.tick.checked).length; $('tickall').checked = n === rows.length; $('tickall').indeterminate = n > 0 && n < rows.length; };
$('tickall').addEventListener('change', () => { for (const r of rows) { r.tick.checked = $('tickall').checked; r.show(); } syncAll(); });

// The selected image shows larger, and its settings fill the controls.
const view = $('turnview'), big = view.querySelector('canvas'), info = view.querySelector('p'), weight = view.querySelector('.weight');
// Zoom wraps the whole preview frame, so a turned picture is never cut off; zooming in redraws it sharper.
let detail = 640;
const zoom = addZoom(view.querySelector('.stage'), { onDetail: z => { const d = Math.min(4000, Math.round(640 * z)); if (d !== detail) { detail = d; if (sel) select(sel, true); } } });
function select(r, keepZoom) {
  if (r !== sel && !keepZoom) zoom.reset();
  sel = r;
  for (const x of rows) x.li.classList.toggle('on', x === r);
  view.hidden = !r;
  if (!r) return;
  $('deg').value = r.t.deg; $('flipH').checked = r.t.flipH; $('flipV').checked = r.t.flipV;
  const { width, height } = fitSize(r.img.naturalWidth, r.img.naturalHeight, { maxW: 640, maxH: 640 });
  const sharp = fitSize(r.img.naturalWidth, r.img.naturalHeight, { maxW: detail, maxH: detail });
  big.width = Math.min(sharp.width, r.img.naturalWidth); big.height = Math.min(sharp.height, r.img.naturalHeight); delete big.dataset.angle; big.style.transition = 'none';
  // Shown at a size that fits the preview box, so it never gets cut off.
  const stage = view.querySelector('.stage'), k = Math.min((stage.clientWidth - 24) / width, (stage.clientHeight - 24) / height);
  big.style.width = `${Math.round(width * k)}px`; big.style.height = `${Math.round(height * k)}px`;
  big.getContext('2d').drawImage(r.img, 0, 0, big.width, big.height);
  showBig(); big.offsetWidth; big.style.transition = '';
}
function showBig() {
  if (!sel) return;
  turnThumb(big, sel.t.deg, sel.t.flipH, sel.t.flipV);
  info.textContent = `${changes(sel.t) ? said(sel.t)[0].toUpperCase() + said(sel.t).slice(1) : 'Left as it is'}${rows.length > 1 ? `, image ${rows.indexOf(sel) + 1} of ${rows.length}` : ''}`;
  weight.replaceChildren(...(!changes(sel.t) ? [] : sel.size ? [`File size: ${formatBytes(sel.file.size)} to ${formatBytes(sel.size)} `, sizeChange(sel.file.size, sel.size)] : ['Working out the file size...']));
}
// Quality matters only for JPG and WebP; with only PNG (or other lossless) images picked, the slider hides.
const lossy = r => /jpeg|webp/.test(outputType(r.file, ''));
const syncQualityRow = () => { $('qualityRow').hidden = rows.length > 0 && !rows.some(lossy); };

// A settings change turns the selected image and every ticked one, then works out the new file sizes a moment later.
function changed() {
  const t = current();
  for (const r of rows) if (r === sel || r.tick.checked) r.t = { ...t };
  for (const r of rows) { r.size = null; r.show(); }
  showBig();
  sizeSoon();
}
function sizeSoon() {
  clearTimeout(timer);
  timer = setTimeout(async () => {
    const me = ++sizing;
    for (const r of rows.filter(x => changes(x.t)).slice(0, 24)) {
      const blob = await rotateImageToBlob(r.img, outputType(r.file, ''), readQuality($('quality')), r.t.deg, r.t.flipH, r.t.flipV).catch(() => null);
      if (me !== sizing) return;
      r.size = blob?.size || null; r.show();
      if (r === sel) showBig();
    }
  }, 400);
}
for (const id of ['deg', 'flipH', 'flipV']) $(id).addEventListener('change', changed);
// Moving the quality changes only the file sizes, not the turn.
$('quality').addEventListener('input', () => { for (const r of rows) { r.size = null; r.show(); } showBig(); sizeSoon(); });
addEventListener('resize', () => { for (const r of rows) r.show(); if (sel) select(sel); });

$('files').addEventListener('change', async () => {
  const me = ++scan, list = $('rlist');
  $('out').textContent = ''; rows = []; sel = null; list.textContent = '';
  for (const file of $('files').files) {
    const img = await loadImage(file).catch(() => null);
    if (me !== scan) return;
    if (!img) continue;
    const r = makeRow(file, img); rows.push(r); list.append(r.li);
  }
  syncQualityRow();
  $('rwrap').hidden = !rows.length; $('tickall').parentElement.hidden = rows.length < 2; $('allhead').hidden = rows.length < 2; syncAll();
  for (const r of rows) r.show();
  if (!rows.length && $('files').files.length) $('out').textContent = 'Could not read that image.';
  select(rows[0] || null);
  sizeSoon();
});

$('go').addEventListener('click', async () => {
  const out = $('out'), todo = rows.filter(r => changes(r.t));
  out.textContent = '';
  if (!todo.length) { out.textContent = rows.length ? 'Pick a turn or a flip first.' : 'Choose some images first.'; return; }
  for (const r of todo) {
    const li = document.createElement('li'); out.append(li);
    try {
      const type = outputType(r.file, '');
      const blob = await rotateImageToBlob(r.img, type, readQuality($('quality')), r.t.deg, r.t.flipH, r.t.flipV);
      resultItem(li, blob, renameExt(r.file.name, extForType(type)), `${said(r.t)}, ${formatBytes(blob.size)}`, { from: r.file.size });
    } catch (e) { li.textContent = e.message; }
  }
  addDownloadAll(out, 'rotated-images.zip');
});
