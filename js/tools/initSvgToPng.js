// Wires the svg-to-png page: one row per picked SVG with a Convert tick box, and a zoomable preview of the selected one. Size, format, and background apply to the selected SVG and every ticked one; each keeps its own.
import { sizeSvg } from '../lib/sizeSvg.js';
import { loadImage } from '../lib/loadImage.js';
import { canvasToBlob } from '../lib/canvasToBlob.js';
import { extForType } from '../lib/extForType.js';
import { renameExt } from '../lib/renameExt.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';
import { sizeChange } from '../lib/sizeChange.js';
import { addZoom } from '../lib/addZoom.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const busy = text => [el('span', { className: 'spin', ariaHidden: 'true' }), text];
const current = () => ({ size: $('size').value, width: +$('width').value || 0, format: $('format').value, bg: $('bg').value });
const NAMES = { 'image/png': 'PNG', 'image/jpeg': 'JPG', 'image/webp': 'WebP' };
let rows = [], sel = null, scan = 0, timer, sizing = 0;

// The output size for a row's settings, keeping the SVG's shape.
function outSize(r, t = r.t) {
  const w = Math.min(16000, Math.round(t.size === 'custom' ? (t.width || r.w) : r.w * +t.size));
  return { w, h: Math.max(1, Math.round(w * r.h / r.w)) };
}
const said = r => { const o = outSize(r); return `${o.w} x ${o.h} ${NAMES[r.t.format]}`; };
// Draws the SVG fresh at a width (sharp at any size); JPG has no see-through, so it gets the background color.
async function render(r, w, t = r.t) {
  const s = sizeSvg(r.text, w), img = await loadImage(new File([s.blob], 'a.svg', { type: 'image/svg+xml' }));
  const c = Object.assign(document.createElement('canvas'), { width: s.width, height: s.height }), ctx = c.getContext('2d');
  if (t.format === 'image/jpeg') { ctx.fillStyle = t.bg; ctx.fillRect(0, 0, c.width, c.height); }
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c;
}
const save = async r => canvasToBlob(await render(r, outSize(r).w), r.t.format, 0.92);

function makeRow(file, text) {
  const base = sizeSvg(text, 0);
  const r = { file, text, w: base.width, h: base.height, t: current(), size: null, thumb: el('canvas') };
  const what = el('span', { className: 'rdims' }), weight = el('span', { className: 'rsize' });
  r.tick = el('input', { type: 'checkbox', checked: true });
  r.li = el('li', { className: 'rrow' }, r.thumb, el('span', { className: 'rinfo' }, el('b', { textContent: file.name }), what, weight), el('label', { className: 'rown' }, r.tick, ' Convert'));
  r.show = () => {
    what.textContent = `${r.w} x ${r.h} to ${said(r)}`;
    weight.replaceChildren(...(r.size ? [`${formatBytes(file.size)} to ${formatBytes(r.size)} `, sizeChange(file.size, r.size)] : busy('Working out the size...')));
    r.li.classList.toggle('picked', r.tick.checked);
  };
  render(r, Math.round(112 * Math.max(1, r.w / r.h))).then(c => { r.thumb.width = c.width; r.thumb.height = c.height; r.thumb.getContext('2d').drawImage(c, 0, 0); }).catch(() => {});
  r.tick.onchange = () => { r.show(); syncAll(); if (r.tick.checked) select(r); };
  r.li.addEventListener('click', e => { if (!e.target.closest('input, label')) select(r); });
  return r;
}
const syncAll = () => { const n = rows.filter(r => r.tick.checked).length; $('tickall').checked = n === rows.length; $('tickall').indeterminate = n > 0 && n < rows.length; $('go').disabled = rows.length > 0 && !n; };
$('tickall').addEventListener('change', () => { for (const r of rows) { r.tick.checked = $('tickall').checked; r.show(); } syncAll(); });

// The selected SVG shows large; zooming in draws it again at the finer size, so it stays sharp.
const view = $('svgview'), big = view.querySelector('canvas'), info = view.querySelector('p'), weight = view.querySelector('.weight');
let detail = 900, drawing = 0;
const zoom = addZoom(big, { onDetail: z => { const d = Math.min(4000, Math.round(900 * z)); if (d !== detail) { detail = d; showBig(); } } });
function select(r) {
  if (r !== sel) zoom.reset();
  sel = r;
  for (const x of rows) x.li.classList.toggle('on', x === r);
  view.hidden = !r;
  if (!r) return;
  $('size').value = r.t.size; $('width').value = r.t.width || ''; $('format').value = r.t.format; $('bg').value = r.t.bg;
  syncView(); showBig();
}
async function showBig() {
  const r = sel; if (!r) return;
  const me = ++drawing, o = outSize(r), k = Math.min(1, detail / Math.max(o.w, o.h));
  info.textContent = `${said(r)}${rows.length > 1 ? `, image ${rows.indexOf(r) + 1} of ${rows.length}` : ''}`;
  weight.replaceChildren(...(r.size ? [`File size: ${formatBytes(r.file.size)} to ${formatBytes(r.size)} `, sizeChange(r.file.size, r.size)] : busy('Working out the file size...')));
  const c = await render(r, Math.max(1, Math.round(o.w * k))).catch(() => null);
  if (me !== drawing || !c) return;
  big.width = c.width; big.height = c.height; big.getContext('2d').drawImage(c, 0, 0);
}
const syncView = () => { $('widthRow').hidden = $('size').value !== 'custom'; $('bgRow').hidden = $('format').value !== 'image/jpeg'; };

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
    for (const r of [sel, ...rows.filter(x => x !== sel)].filter(Boolean).slice(0, 24)) {
      const blob = await save(r).catch(() => null);
      if (me !== sizing) return;
      r.size = blob?.size || null; r.show();
      if (r === sel) showBig();
    }
  }, 400);
}
for (const id of ['size', 'format', 'bg']) $(id).addEventListener('change', changed);
$('width').addEventListener('input', () => { clearTimeout(changed.t); changed.t = setTimeout(changed, 400); });
syncView();

$('files').addEventListener('change', async () => {
  const me = ++scan, list = $('rlist');
  $('out').textContent = ''; rows = []; sel = null; list.textContent = '';
  for (const file of $('files').files) {
    const text = await file.text().catch(() => '');
    if (me !== scan) return;
    try { const r = makeRow(file, text); rows.push(r); list.append(r.li); r.show(); }
    catch (e) { $('out').append(el('li', { textContent: `${file.name}: ${e.message}` })); }
  }
  $('rwrap').hidden = !rows.length; $('tickall').parentElement.hidden = $('allhead').hidden = rows.length < 2; syncAll();
  select(rows[0] || null);
  sizeSoon();
});

$('go').addEventListener('click', async () => {
  const out = $('out'); out.textContent = '';
  const todo = rows.filter(r => r.tick.checked);
  if (!todo.length) { out.textContent = rows.length ? 'Tick at least one SVG.' : 'Choose some SVG files first.'; return; }
  clearTimeout(timer); sizing++;
  const go = $('go'), label = go.innerHTML, items = todo.map(r => { const li = el('li', { className: 'busy', textContent: `Waiting: ${r.file.name}` }); out.append(li); return li; });
  go.disabled = true; go.setAttribute('aria-busy', 'true');
  for (const [i, r] of todo.entries()) {
    const li = items[i];
    go.replaceChildren(...busy(`Converting ${i + 1} of ${todo.length}...`));
    li.replaceChildren(...busy(`Drawing ${r.file.name}...`));
    try {
      const blob = await save(r);
      li.className = ''; li.textContent = '';
      resultItem(li, blob, renameExt(r.file.name, extForType(r.t.format)), `${said(r)}, ${formatBytes(blob.size)}`, { from: r.file.size });
    } catch (e) { li.className = ''; li.textContent = `${r.file.name}: ${e.message}`; }
  }
  go.innerHTML = label; go.removeAttribute('aria-busy'); go.disabled = false;
  addDownloadAll(out, 'svg-images.zip');
});
