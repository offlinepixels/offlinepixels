// Wires the add-border page: one row per picked image with a Border tick box and a live preview of the selected one. The settings apply to the selected image and every ticked one; each image keeps the border it was given.
import { loadImage } from '../lib/loadImage.js';
import { borderImageToBlob } from '../lib/borderImageToBlob.js';
import { borderCanvas } from '../lib/borderCanvas.js';
import { outputType } from '../lib/outputType.js';
import { extForType } from '../lib/extForType.js';
import { readQuality } from '../lib/readQuality.js';
import { renameExt } from '../lib/renameExt.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';
import { sizeChange } from '../lib/sizeChange.js';
import { addZoom } from '../lib/addZoom.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const SIDES = ['top', 'right', 'bottom', 'left'];
const FIELDS = ['sides', 'blend', 'style', 'gap', 'gapclear', 'unit', 'size', 'fill', 'color', 'color2', 'dir', ...SIDES.flatMap(k => [`w${k}`, `c${k}`])];
const val = id => $(id).type === 'checkbox' ? $(id).checked : $(id).value;
const current = () => Object.fromEntries(FIELDS.map(id => [id, val(id)]));
// The border in pixels for one image. A percent border is measured against the shorter side, so it looks the same on tall and wide pictures.
function spec(r) {
  const t = r.t, each = t.sides === 'each';
  const px = v => Math.round(Math.max(0, +v || 0) * (t.unit === 'pct' ? Math.min(r.w, r.h) / 100 : 1));
  const out = { fill: each ? 'sides' : t.fill, color: t.color, color2: t.color2, dir: t.dir, style: t.style, gap: t.gap, gapClear: t.gapclear, blend: t.blend };
  for (const k of SIDES) { out[k] = px(each ? t[`w${k}`] : t.size); out[`c${k}`] = t[`c${k}`]; }
  return out;
}
function said(r) {
  const p = spec(r), W = r.w + p.left + p.right, H = r.h + p.top + p.bottom;
  if (!p.top && !p.right && !p.bottom && !p.left) return 'no border';
  const kind = p.fill === 'sides' ? `${p.blend ? 'blended ' : ''}borders ${p.top}, ${p.right}, ${p.bottom}, ${p.left} pixels (top, right, bottom, left)` : `${p.top} pixel ${p.fill === 'gradient' ? 'gradient ' : ''}border`;
  const style = p.style && p.style !== 'solid' ? `${$('style').querySelector(`[value=${p.style}]`).textContent.replace(/ \(.*/, '').toLowerCase()}, ` : '';
  return `${style}${kind}, becomes ${W} x ${H}`;
}
let rows = [], sel = null, scan = 0, timer, sizing = 0;

// A small copy with the border in proportion, for the thumbnails and the preview.
function paint(canvas, r, max) {
  const p = spec(r), k = Math.min(1, max / Math.max(r.w + p.left + p.right, r.h + p.top + p.bottom));
  const c = borderCanvas(r.img, p, k);
  canvas.width = c.width; canvas.height = c.height; canvas.getContext('2d').drawImage(c, 0, 0);
}
function makeRow(file, img) {
  const r = { file, img, w: img.naturalWidth, h: img.naturalHeight, t: current(), size: null, thumb: el('canvas') };
  const what = el('span', { className: 'rdims' }), weight = el('span', { className: 'rsize' });
  r.tick = el('input', { type: 'checkbox', checked: true });
  r.li = el('li', { className: 'rrow' }, r.thumb, el('span', { className: 'rinfo' }, el('b', { textContent: file.name }), what, weight), el('label', { className: 'rown' }, r.tick, ' Border'));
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

// The selected image shows large, and its settings fill the controls.
const view = $('bordview'), big = view.querySelector('canvas'), info = view.querySelector('p'), weight = view.querySelector('.weight');
// Zooming in redraws the preview sharper, up to the photo's full size, so details can be checked up close.
let detail = 900;
const zoom = addZoom(big, { onDetail: z => { const d = Math.min(4000, Math.round(900 * z)); if (d !== detail) { detail = d; showBig(); } } });
function select(r) {
  if (r !== sel) zoom.reset();
  sel = r;
  for (const x of rows) x.li.classList.toggle('on', x === r);
  view.hidden = !r;
  if (!r) return;
  for (const id of FIELDS) { if ($(id).type === 'checkbox') $(id).checked = r.t[id]; else $(id).value = r.t[id]; }
  syncView();
  showBig();
}
// fast: while a slider moves, draw at the normal size so it keeps up.
function showBig(fast) {
  if (!sel) return;
  paint(big, sel, fast ? 900 : detail);
  info.textContent = `${said(sel)[0].toUpperCase() + said(sel).slice(1)}${rows.length > 1 ? `, image ${rows.indexOf(sel) + 1} of ${rows.length}` : ''}`;
  weight.replaceChildren(...(sel.size ? [`File size: ${formatBytes(sel.file.size)} to ${formatBytes(sel.size)} `, sizeChange(sel.file.size, sel.size)] : ['Working out the file size...']));
}

// A settings change goes to the selected image and every ticked one, then the new file sizes are worked out a moment later.
function changed() {
  syncView();
  const t = current();
  for (const r of rows) if (r === sel || r.tick.checked) r.t = { ...t };
  for (const r of rows) { r.size = null; r.show(); }
  showBig(); sizeSoon();
}
function sizeSoon() {
  clearTimeout(timer);
  timer = setTimeout(async () => {
    const me = ++sizing;
    for (const r of rows.slice(0, 24)) {
      const blob = await borderImageToBlob(r.img, outputType(r.file, $('format').value), readQuality($('quality')), spec(r)).catch(() => null);
      if (me !== sizing) return;
      r.size = blob?.size || null; r.show();
      if (r === sel) showBig();
    }
  }, 400);
}
// Only the controls that matter for the chosen sides and fill show.
function syncView() {
  const each = $('sides').value === 'each', grad = !each && $('fill').value === 'gradient';
  $('allRow').hidden = $('fillRow').hidden = $('colorRow').hidden = each; $('eachRow').hidden = !each;
  $('color2Row').hidden = $('dirRow').hidden = !grad;
  $('colorLabel').textContent = grad ? 'From' : 'Color';
  $('gapRow').hidden = $('style').value === 'solid';
}
for (const id of FIELDS) { $(id).addEventListener('input', changed); $(id).addEventListener('change', changed); }
syncView();
// Format and quality change only the file sizes.
const resize = () => { for (const r of rows) { r.size = null; r.show(); } showBig(); sizeSoon(); };
$('format').addEventListener('change', resize); $('quality').addEventListener('input', resize);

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
  for (const r of rows) {
    const li = document.createElement('li'); out.append(li);
    try {
      const type = outputType(r.file, $('format').value);
      const blob = await borderImageToBlob(r.img, type, readQuality($('quality')), spec(r));
      resultItem(li, blob, renameExt(r.file.name, extForType(type)), `${said(r)}, ${formatBytes(blob.size)}`, { from: r.file.size });
    } catch (e) { li.textContent = e.message; }
  }
  addDownloadAll(out, 'bordered-images.zip');
});
