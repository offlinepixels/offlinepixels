// Wires the resize-image page: one row per picked image with a tick box. The size fields apply to the ticked images, and each image keeps the size it was given, so images can be sized all at once or one by one. A live to-scale preview shows the selected image.
import { loadImage } from '../lib/loadImage.js';
import { fitSize } from '../lib/fitSize.js';
import { imageToBlob } from '../lib/imageToBlob.js';
import { outputType } from '../lib/outputType.js';
import { extForType } from '../lib/extForType.js';
import { readQuality } from '../lib/readQuality.js';
import { renameExt } from '../lib/renameExt.js';
import { formatBytes } from '../lib/formatBytes.js';
import { newCanvas } from '../lib/newCanvas.js';
import { resultItem } from '../lib/resultItem.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';
import { sizeChange } from '../lib/sizeChange.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const shared = () => document.querySelector('input[name=mode]:checked').value === 'pct'
  ? { percent: +$('percent').value || 100 } : { maxW: +$('maxW').value, maxH: +$('maxH').value };
let rows = [], sel = null, scan = 0, timer, sizing = 0;
// Each image keeps the size spec it was last given; null means it has not been given one and stays as it is.
const optsOf = r => r.opts || {};
const dimsOf = r => fitSize(r.img.naturalWidth, r.img.naturalHeight, optsOf(r));

// One row per image: thumbnail, name, old and new size, file size, and a Resize tick box.
function makeRow(file, img) {
  const r = { file, img, opts: null, size: null };
  const thumb = newCanvas(...Object.values(fitSize(img.naturalWidth, img.naturalHeight, { maxW: 56, maxH: 56 })), img);
  const dims = el('span', { className: 'rdims' }), weight = el('span', { className: 'rsize' });
  r.tick = el('input', { type: 'checkbox', checked: true });
  r.li = el('li', { className: 'rrow' }, thumb, el('span', { className: 'rinfo' }, el('b', { textContent: file.name }), dims, weight), el('label', { className: 'rown' }, r.tick, ' Resize'));
  r.show = () => {
    const { width, height } = dimsOf(r), same = !r.opts || (width === img.naturalWidth && height === img.naturalHeight);
    dims.textContent = same ? `${img.naturalWidth}x${img.naturalHeight}, unchanged` : `${img.naturalWidth}x${img.naturalHeight} to ${width}x${height}`;
    weight.replaceChildren(...(r.size && !same ? [sizeChange(file.size, r.size)] : []));
    r.li.classList.toggle('picked', r.tick.checked);
  };
  r.tick.onchange = () => { r.show(); syncAll(); if (r.tick.checked) select(r); };
  r.li.addEventListener('click', e => { if (!e.target.closest('input, label')) select(r); });
  return r;
}
const syncAll = () => { const n = rows.filter(r => r.tick.checked).length; $('tickall').checked = n === rows.length; $('tickall').indeterminate = n > 0 && n < rows.length; };
$('tickall').addEventListener('change', () => { for (const r of rows) r.tick.checked = $('tickall').checked; for (const r of rows) r.show(); syncAll(); });

function select(r) {
  sel = r;
  for (const x of rows) x.li.classList.toggle('on', x === r);
  preview();
}

// Live preview of the selected image: its original size as a dashed frame and its new size inside, to scale.
const view = $('sizeview'), frame = view.querySelector('.was'), pic = view.querySelector('canvas'), info = view.querySelector('p'), weight = view.querySelector('.weight');
function preview() {
  view.hidden = !sel;
  if (!sel) return;
  const img = sel.img, w0 = img.naturalWidth, h0 = img.naturalHeight, { width, height } = dimsOf(sel);
  const W = Math.min(view.clientWidth || 320, 420), H = Math.min(300, W * h0 / w0);
  const k = Math.min(W / Math.max(w0, width), H / Math.max(h0, height));
  frame.style.width = `${w0 * k}px`; frame.style.height = `${h0 * k}px`;
  pic.width = Math.max(1, Math.round(width * k)); pic.height = Math.max(1, Math.round(height * k));
  pic.getContext('2d').drawImage(img, 0, 0, pic.width, pic.height);
  view.querySelector('.stage').style.height = `${H}px`;
  const o = optsOf(sel), boxed = o.maxW && o.maxH && (width !== o.maxW || height !== o.maxH);
  info.textContent = `${w0}x${h0} to ${width}x${height} pixels (${Math.round((width / w0) * 100)}%)${rows.length > 1 ? `, image ${rows.indexOf(sel) + 1} of ${rows.length}` : ''}`;
  info.title = boxed ? `The shape is kept, so it fits inside ${o.maxW}x${o.maxH} without stretching.` : '';
  weight.replaceChildren(...(sel.size ? [`File size: ${formatBytes(sel.file.size)} to ${formatBytes(sel.size)} `, sizeChange(sel.file.size, sel.size)] : ['Working out the file size...']));
}

// After any change: new sizes at once, then the real file sizes, saved one image at a time a moment later.
function changed(fromFields = true) {
  if (fromFields) for (const r of rows) if (r.tick.checked) r.opts = shared();
  for (const r of rows) { r.size = null; r.show(); }
  preview();
  clearTimeout(timer);
  timer = setTimeout(async () => {
    const me = ++sizing, type = f => outputType(f, $('format').value), q = readQuality($('quality'));
    for (const r of rows.slice(0, 24)) {
      const { width, height } = dimsOf(r);
      if (!r.opts || (width === r.img.naturalWidth && height === r.img.naturalHeight && !$('format').value)) continue;
      const blob = await imageToBlob(r.img, type(r.file), q, width, height).catch(() => null);
      if (me !== sizing) return;
      r.size = blob?.size || null; r.show();
      if (r === sel) preview();
    }
  }, 400);
}

$('files').addEventListener('change', async () => {
  const me = ++scan, list = $('rlist');
  rows = []; sel = null; list.textContent = '';
  for (const file of $('files').files) {
    const img = await loadImage(file).catch(() => null);
    if (me !== scan) return;
    if (!img) continue;
    const r = makeRow(file, img); rows.push(r); list.append(r.li);
  }
  $('rwrap').hidden = rows.length < 2; $('allhead').hidden = rows.length < 2; syncAll();
  select(rows[0] || null);
  changed();
});
for (const id of ['maxW', 'maxH', 'percent']) $(id).addEventListener('input', () => changed());
for (const r of document.querySelectorAll('input[name=mode]')) r.addEventListener('input', () => changed());
for (const id of ['format', 'quality']) $(id).addEventListener('input', () => changed(false));
$('format').addEventListener('change', () => changed(false));
addEventListener('resize', preview);
// Shared width and height follow the selected image's shape, so the numbers typed are the size it gets.
const link = (from, to, ratio) => $(from).addEventListener('input', () => {
  if (!sel || !$(from).value) return;
  $(to).value = Math.max(1, Math.round(+$(from).value * ratio()));
  document.querySelector('input[name=mode][value=px]').checked = true;
  changed();
});
link('maxW', 'maxH', () => sel.img.naturalHeight / sel.img.naturalWidth);
link('maxH', 'maxW', () => sel.img.naturalWidth / sel.img.naturalHeight);

$('go').addEventListener('click', async () => {
  const q = readQuality($('quality')), out = $('out');
  out.textContent = '';
  const todo = rows.filter(r => r.opts);
  if (!todo.length) { out.textContent = rows.length ? 'Tick the images to resize and type a size first.' : 'Choose some images first.'; return; }
  for (const r of todo) {
    const li = document.createElement('li'); out.append(li);
    try {
      const type = outputType(r.file, $('format').value), { width, height } = dimsOf(r);
      const blob = await imageToBlob(r.img, type, q, width, height);
      resultItem(li, blob, renameExt(r.file.name, extForType(type)), `${r.img.naturalWidth}x${r.img.naturalHeight} to ${width}x${height}, ${formatBytes(r.file.size)} to ${formatBytes(blob.size)}`, { from: r.file.size });
    } catch (e) { li.textContent = e.message; }
  }
  addDownloadAll(out, 'resized-images.zip');
});
