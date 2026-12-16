// Wires the watermark-image page: one row per picked image with a Watermark tick box and a live preview of the selected one. The settings apply to the selected image and every ticked one; each image keeps the watermark it was given.
import { loadImage } from '../lib/loadImage.js';
import { watermarkImageToBlob } from '../lib/watermarkImageToBlob.js';
import { drawWatermark } from '../lib/drawWatermark.js';
import { outputType } from '../lib/outputType.js';
import { extForType } from '../lib/extForType.js';
import { renameExt } from '../lib/renameExt.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';
import { sizeChange } from '../lib/sizeChange.js';
import { newCanvas } from '../lib/newCanvas.js';
import { fitSize } from '../lib/fitSize.js';
import { readQuality } from '../lib/readQuality.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const WHERE = { 'bottom-right': 'bottom right', 'bottom-left': 'bottom left', 'top-right': 'top right', 'top-left': 'top left', 'middle-center': 'center', tile: 'repeated across' };
const current = () => ({ text: $('text').value.trim(), where: $('where').value, opacity: +$('opacity').value / 100, sizePct: +$('size').value, color: $('color').value });
const said = t => t.text ? `"${t.text}", ${WHERE[t.where]}` : 'no watermark';
let rows = [], sel = null, scan = 0, timer, sizing = 0;

// A small copy of the picture with its watermark drawn at the same proportions as the saved file.
function paint(canvas, r, max) {
  const { width, height } = fitSize(r.img.naturalWidth, r.img.naturalHeight, { maxW: max, maxH: max });
  const w = Math.min(width, r.img.naturalWidth), h = Math.min(height, r.img.naturalHeight);
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d'); ctx.drawImage(r.img, 0, 0, w, h);
  drawWatermark(ctx, w, h, r.t);
}

function makeRow(file, img) {
  const r = { file, img, t: current(), size: null, thumb: el('canvas') };
  const what = el('span', { className: 'rdims' }), weight = el('span', { className: 'rsize' });
  r.tick = el('input', { type: 'checkbox', checked: true });
  r.li = el('li', { className: 'rrow' }, r.thumb, el('span', { className: 'rinfo' }, el('b', { textContent: file.name }), what, weight), el('label', { className: 'rown' }, r.tick, ' Watermark'));
  r.show = () => {
    what.textContent = said(r.t);
    weight.replaceChildren(...(r.size && r.t.text ? [sizeChange(file.size, r.size)] : []));
    r.li.classList.toggle('picked', r.tick.checked);
    paint(r.thumb, r, 112);
  };
  r.tick.onchange = () => { r.show(); syncAll(); if (r.tick.checked) select(r); };
  r.li.addEventListener('click', e => { if (!e.target.closest('input, label')) select(r); });
  return r;
}
const syncAll = () => { const n = rows.filter(r => r.tick.checked).length; $('tickall').checked = n === rows.length; $('tickall').indeterminate = n > 0 && n < rows.length; };
$('tickall').addEventListener('change', () => { for (const r of rows) { r.tick.checked = $('tickall').checked; r.show(); } syncAll(); });

// The selected image shows large, and its settings fill the controls.
const view = $('markview'), big = view.querySelector('canvas'), info = view.querySelector('p'), weight = view.querySelector('.weight');
function select(r) {
  sel = r;
  for (const x of rows) x.li.classList.toggle('on', x === r);
  view.hidden = !r;
  if (!r) return;
  $('text').value = r.t.text;
  $('where').value = r.t.where; $('size').value = r.t.sizePct; $('opacity').value = Math.round(r.t.opacity * 100); $('color').value = r.t.color;
  showBig();
}
function showBig() {
  if (!sel) return;
  paint(big, sel, 900);
  info.textContent = `${said(sel.t)[0].toUpperCase() + said(sel.t).slice(1)}${rows.length > 1 ? `, image ${rows.indexOf(sel) + 1} of ${rows.length}` : ''}`;
  weight.replaceChildren(...(!sel.t.text ? [] : sel.size ? [`File size: ${formatBytes(sel.file.size)} to ${formatBytes(sel.size)} `, sizeChange(sel.file.size, sel.size)] : ['Working out the file size...']));
}
const lossy = r => /jpeg|webp/.test(outputType(r.file, ''));
const syncQualityRow = () => { $('qualityRow').hidden = rows.length > 0 && !rows.some(lossy); };

// A settings change goes to the selected image and every ticked one, then the new file sizes are worked out a moment later.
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
    for (const r of rows.filter(x => x.t.text).slice(0, 24)) {
      const blob = await watermarkImageToBlob(r.img, outputType(r.file, ''), readQuality($('quality')), r.t).catch(() => null);
      if (me !== sizing) return;
      r.size = blob?.size || null; r.show();
      if (r === sel) showBig();
    }
  }, 500);
}
$('text').addEventListener('input', changed);
for (const id of ['where', 'size', 'opacity', 'color']) { $(id).addEventListener('input', changed); $(id).addEventListener('change', changed); }
$('quality').addEventListener('input', () => { for (const r of rows) { r.size = null; r.show(); } showBig(); sizeSoon(); });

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
  const out = $('out'), todo = rows.filter(r => r.t.text);
  out.textContent = '';
  if (!todo.length) { out.textContent = rows.length ? 'Type the watermark text first.' : 'Choose some images first.'; return; }
  for (const r of todo) {
    const li = document.createElement('li'); out.append(li);
    try {
      const type = outputType(r.file, '');
      const blob = await watermarkImageToBlob(r.img, type, readQuality($('quality')), r.t);
      resultItem(li, blob, renameExt(r.file.name, extForType(type)).replace(/(\.\w+)$/, '-watermarked$1'), `${said(r.t)}, ${formatBytes(blob.size)}`, { from: r.file.size });
    } catch (e) { li.textContent = e.message; }
  }
  addDownloadAll(out, 'watermarked-images.zip');
});
