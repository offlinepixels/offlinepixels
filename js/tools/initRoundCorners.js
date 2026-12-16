// Wires the round-corners page: one row per picked image with a Round tick box and a zoomable live preview of the selected one. The shape applies to the selected image and every ticked one; each image keeps its own.
import { loadImage } from '../lib/loadImage.js';
import { roundImageToBlob } from '../lib/roundImageToBlob.js';
import { roundCanvas } from '../lib/roundCanvas.js';
import { renameExt } from '../lib/renameExt.js';
import { formatBytes } from '../lib/formatBytes.js';
import { readQuality } from '../lib/readQuality.js';
import { resultItem } from '../lib/resultItem.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';
import { sizeChange } from '../lib/sizeChange.js';
import { addZoom } from '../lib/addZoom.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const PAINT = ['fill', 'bcolor', 'bcolor2', 'dir', 'ctl', 'ctr', 'cbr', 'cbl', 'blend'];
const paintOf = t => ({ fill: t.fill, color: t.bcolor, color2: t.bcolor2, dir: t.dir, ctl: t.ctl, ctr: t.ctr, cbr: t.cbr, cbl: t.cbl, blend: t.blend });
const current = () => ({ shape: $('shape').value, radius: +$('radius').value, border: +$('border').value, ...Object.fromEntries(PAINT.map(id => [id, $(id).type === 'checkbox' ? $(id).checked : $(id).value])) });
const circle = t => t.shape === 'circle';
const said = (r, t = r.t) => shapeSaid(r, t) + (t.border ? `, ${t.border} percent ${{ gradient: 'gradient ', corners: 'four color ' }[t.fill] || ''}border` : '');
const shapeSaid = (r, t) => circle(t) ? `Perfect circle, ${Math.min(r.w, r.h)} x ${Math.min(r.w, r.h)}` : t.radius >= 50 ? 'Fully round (an oval unless the picture is square)' : t.radius ? `Corners rounded ${t.radius} percent` : 'square corners';
const fmt = () => $('format').value;
let rows = [], sel = null, scan = 0, timer, sizing = 0;

function paint(canvas, r, max) {
  const k = Math.min(1, max / Math.max(r.w, r.h)), c = roundCanvas(r.img, r.t.radius, circle(r.t), k, r.t.border, paintOf(r.t));
  canvas.width = c.width; canvas.height = c.height; canvas.getContext('2d').drawImage(c, 0, 0);
}
function makeRow(file, img) {
  const r = { file, img, w: img.naturalWidth, h: img.naturalHeight, t: current(), size: null, thumb: el('canvas') };
  const what = el('span', { className: 'rdims' }), weight = el('span', { className: 'rsize' });
  r.tick = el('input', { type: 'checkbox', checked: true });
  r.li = el('li', { className: 'rrow' }, r.thumb, el('span', { className: 'rinfo' }, el('b', { textContent: file.name }), what, weight), el('label', { className: 'rown' }, r.tick, ' Round'));
  r.show = () => {
    what.textContent = said(r);
    weight.replaceChildren(...(r.size ? [sizeChange(file.size, r.size)] : []));
    r.li.classList.toggle('picked', r.tick.checked);
    paint(r.thumb, r, 112);
  };
  r.tick.onchange = () => { r.show(); syncAll(); if (r.tick.checked) select(r); };
  r.li.addEventListener('click', e => { if (!e.target.closest('input, label')) select(r); });
  return r;
}
const syncAll = () => { const n = rows.filter(r => r.tick.checked).length; $('tickall').checked = n === rows.length; $('tickall').indeterminate = n > 0 && n < rows.length; };
$('tickall').addEventListener('change', () => { for (const r of rows) { r.tick.checked = $('tickall').checked; r.show(); } syncAll(); });

// The selected image shows large and can be zoomed; zooming in redraws it sharper.
const view = $('roundview'), big = view.querySelector('canvas'), info = view.querySelector('p'), weight = view.querySelector('.weight');
let detail = 900;
const zoom = addZoom(big, { onDetail: z => { const d = Math.min(4000, Math.round(900 * z)); if (d !== detail) { detail = d; showBig(); } } });
function select(r) {
  if (r !== sel) zoom.reset();
  sel = r;
  for (const x of rows) x.li.classList.toggle('on', x === r);
  view.hidden = !r;
  if (!r) return;
  $('shape').value = r.t.shape; $('radius').value = r.t.radius; $('radius').nextElementSibling.value = r.t.radius;
  $('border').value = r.t.border; $('border').nextElementSibling.value = r.t.border; for (const id of PAINT) $(id)[$(id).type === 'checkbox' ? 'checked' : 'value'] = r.t[id];
  syncView(); showBig();
}
function showBig(fast) {
  if (!sel) return;
  paint(big, sel, fast ? 900 : detail);
  info.textContent = `${said(sel)}${rows.length > 1 ? `, image ${rows.indexOf(sel) + 1} of ${rows.length}` : ''}`;
  weight.replaceChildren(...(sel.size ? [`File size: ${formatBytes(sel.file.size)} to ${formatBytes(sel.size)} `, sizeChange(sel.file.size, sel.size)] : ['Working out the file size...']));
}
// The roundness slider only matters for rounded corners.
const syncView = () => { $('radiusRow').hidden = $('shape').value === 'circle'; const f = $('fill').value, on = !!+$('border').value; $('bfillRow').hidden = !on; $('bcolorRow').hidden = !on || f === 'corners'; $('bcolor2Row').hidden = $('dirRow').hidden = !on || f !== 'gradient'; $('cornerRow').hidden = !on || f !== 'corners'; $('bcolorLabel').textContent = f === 'gradient' ? 'From' : 'Border color'; $('qualityRow').hidden = fmt() !== 'image/webp'; };

// A change goes to the selected image and every ticked one, then the new file sizes are worked out a moment later.
function changed() {
  syncView();
  const t = current();
  for (const r of rows) if (r === sel || r.tick.checked) r.t = { ...t };
  for (const r of rows) { r.size = null; r.show(); }
  showBig(); sizeSoon();
}
const save = r => roundImageToBlob(r.img, r.t.radius, circle(r.t), fmt(), readQuality($('quality')), r.t.border, paintOf(r.t));
function sizeSoon() {
  clearTimeout(timer);
  timer = setTimeout(async () => {
    const me = ++sizing;
    for (const r of rows.slice(0, 24)) {
      const blob = await save(r).catch(() => null);
      if (me !== sizing) return;
      r.size = blob?.size || null; r.show();
      if (r === sel) showBig();
    }
  }, 500);
}
// The slider redraws the preview while it moves; the list catches up when it stops.
for (const id of ['radius', 'border', ...PAINT]) {
  $(id).addEventListener('input', () => { if ($(id).nextElementSibling?.tagName === 'OUTPUT') $(id).nextElementSibling.value = $(id).value; syncView(); if (sel) { sel.t = current(); showBig(true); } });
  $(id).addEventListener('change', changed);
}
$('shape').addEventListener('change', changed);
const resize = () => { syncView(); for (const r of rows) { r.size = null; r.show(); } showBig(); sizeSoon(); };
$('format').addEventListener('change', resize); $('quality').addEventListener('input', resize);
syncView();

$('files').addEventListener('change', async () => {
  const me = ++scan, list = $('rlist');
  $('out').textContent = ''; rows = []; sel = null; list.textContent = '';
  for (const file of $('files').files) {
    const img = await loadImage(file).catch(() => null);
    if (me !== scan) return;
    if (!img) continue;
    const r = makeRow(file, img); rows.push(r); list.append(r.li);
  }
  $('rwrap').hidden = !rows.length; $('tickall').parentElement.hidden = $('allhead').hidden = rows.length < 2; syncAll();
  for (const r of rows) r.show();
  if (!rows.length && $('files').files.length) $('out').textContent = 'Could not read that image.';
  select(rows[0] || null);
  sizeSoon();
});

$('go').addEventListener('click', async () => {
  const out = $('out'); out.textContent = '';
  if (!rows.length) { out.textContent = 'Choose some images first.'; return; }
  const ext = fmt() === 'image/webp' ? 'webp' : 'png';
  for (const r of rows) {
    const li = document.createElement('li'); out.append(li);
    try {
      const blob = await save(r);
      resultItem(li, blob, renameExt(r.file.name, ext), `${said(r)}, ${ext.toUpperCase()} with see-through corners, ${formatBytes(blob.size)}`, { from: r.file.size });
    } catch (e) { li.textContent = e.message; }
  }
  addDownloadAll(out, 'rounded-images.zip');
});
