// Wires the adjust-image page: one row per picked image with an Adjust tick box, a live preview of the selected one, phone-style looks shown on that photo, and brightness, contrast, saturation, and warmth sliders. The settings apply to the selected image and every ticked one; each image keeps its own.
import { loadImage } from '../lib/loadImage.js';
import { adjustedCanvas } from '../lib/adjustedCanvas.js';
import { photoFilters } from '../lib/photoFilters.js';
import { canvasToBlob } from '../lib/canvasToBlob.js';
import { outputType } from '../lib/outputType.js';
import { extForType } from '../lib/extForType.js';
import { readQuality } from '../lib/readQuality.js';
import { renameExt } from '../lib/renameExt.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';
import { sizeChange } from '../lib/sizeChange.js';
import { addZoom } from '../lib/addZoom.js';
import { track } from '../lib/track.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const SLIDERS = ['brightness', 'contrast', 'saturation', 'warmth'];
const LOOKS = photoFilters(), NAME = Object.fromEntries(LOOKS.map(f => [f.key, f.label]));
const current = () => ({ look: $('look').value, ...Object.fromEntries(SLIDERS.map(id => [id, +$(id).value])) });
const changes = t => t.look !== 'original' || SLIDERS.some(k => t[k]);
function said(t) {
  const parts = [t.look !== 'original' && NAME[t.look], ...SLIDERS.filter(k => t[k]).map(k => `${k} ${t[k] > 0 ? '+' : ''}${t[k]}`)].filter(Boolean);
  return parts.length ? parts.join(', ') : 'left as it is';
}
let rows = [], sel = null, scan = 0, timer, sizing = 0;

function paint(canvas, r, max) {
  const c = adjustedCanvas(r.img, r.t, max);
  canvas.width = c.width; canvas.height = c.height; canvas.getContext('2d').drawImage(c, 0, 0);
}
function makeRow(file, img) {
  const r = { file, img, t: current(), size: null, thumb: el('canvas') };
  const what = el('span', { className: 'rdims' }), weight = el('span', { className: 'rsize' });
  r.tick = el('input', { type: 'checkbox', checked: true });
  r.li = el('li', { className: 'rrow' }, r.thumb, el('span', { className: 'rinfo' }, el('b', { textContent: file.name }), what, weight), el('label', { className: 'rown' }, r.tick, ' Adjust'));
  r.show = () => {
    what.textContent = said(r.t);
    weight.replaceChildren(...(r.size && changes(r.t) ? [sizeChange(file.size, r.size)] : []));
    r.li.classList.toggle('picked', r.tick.checked);
    paint(r.thumb, r, 112);
  };
  r.tick.onchange = () => { r.show(); syncAll(); if (r.tick.checked) select(r); };
  r.li.addEventListener('click', e => { if (!e.target.closest('input, label')) select(r); });
  return r;
}
const syncAll = () => { const n = rows.filter(r => r.tick.checked).length; $('tickall').checked = n === rows.length; $('tickall').indeterminate = n > 0 && n < rows.length; };
$('tickall').addEventListener('change', () => { for (const r of rows) { r.tick.checked = $('tickall').checked; r.show(); } syncAll(); });

// Looks: a strip of one-tap looks, each shown on the selected photo, like a phone's photo editor.
const lookBtns = LOOKS.map(f => {
  const b = el('button', { type: 'button', className: 'look' }, el('canvas'), f.label);
  b.onclick = () => { $('look').value = f.key; markLook(); changed(); track('adjust_look', { look: f.key }); };
  $('looks').append(b);
  return { f, b };
});
const markLook = () => { for (const { f, b } of lookBtns) b.setAttribute('aria-pressed', f.key === $('look').value); };
function lookThumbs() {
  if (!sel) return;
  $('looks').classList.add('ready');
  for (const { f, b } of lookBtns) {
    const c = adjustedCanvas(sel.img, { look: f.key }, 120), cv = b.querySelector('canvas');
    cv.width = c.width; cv.height = c.height; cv.getContext('2d').drawImage(c, 0, 0);
  }
}

// The selected image shows large, and its settings fill the controls.
const view = $('adjview'), big = view.querySelector('canvas'), info = view.querySelector('p'), weight = view.querySelector('.weight');
// Zooming in redraws the preview sharper, up to the photo's full size, so details can be checked up close.
let detail = 900;
const zoom = addZoom(big, { onDetail: z => { const d = Math.min(4000, Math.round(900 * z)); if (d !== detail) { detail = d; showBig(); } } });
function select(r) {
  if (r !== sel) zoom.reset();
  sel = r;
  for (const x of rows) x.li.classList.toggle('on', x === r);
  view.hidden = !r;
  if (!r) return;
  $('look').value = r.t.look; markLook();
  for (const id of SLIDERS) { $(id).value = r.t[id]; $(id).nextElementSibling.value = r.t[id]; }
  lookThumbs(); showBig();
}
// fast: while a slider moves, draw at the normal size so it keeps up.
function showBig(fast) {
  if (!sel) return;
  paint(big, sel, fast ? 900 : detail);
  info.textContent = `${said(sel.t)[0].toUpperCase() + said(sel.t).slice(1)}${rows.length > 1 ? `, image ${rows.indexOf(sel) + 1} of ${rows.length}` : ''}`;
  weight.replaceChildren(...(!changes(sel.t) ? [] : sel.size ? [`File size: ${formatBytes(sel.file.size)} to ${formatBytes(sel.size)} `, sizeChange(sel.file.size, sel.size)] : ['Working out the file size...']));
}

// A settings change goes to the selected image and every ticked one, then the new file sizes are worked out a moment later.
function changed() {
  const t = current();
  for (const r of rows) if (r === sel || r.tick.checked) r.t = { ...t };
  for (const r of rows) { r.size = null; r.show(); }
  showBig(); sizeSoon();
}
const save = r => canvasToBlob(adjustedCanvas(r.img, r.t), outputType(r.file, $('format').value), readQuality($('quality')));
function sizeSoon() {
  clearTimeout(timer);
  timer = setTimeout(async () => {
    const me = ++sizing;
    for (const r of rows.filter(x => changes(x.t)).slice(0, 24)) {
      const blob = await save(r).catch(() => null);
      if (me !== sizing) return;
      r.size = blob?.size || null; r.show();
      if (r === sel) showBig();
    }
  }, 500);
}
// Sliders redraw the preview while they move; the thumbnails in the list catch up when they stop.
for (const id of SLIDERS) {
  $(id).addEventListener('input', () => { $(id).nextElementSibling.value = $(id).value; if (sel) { sel.t = current(); showBig(true); } });
  $(id).addEventListener('change', changed);
}
$('look').addEventListener('change', () => { markLook(); changed(); });
$('reset').addEventListener('click', () => {
  $('look').value = 'original'; markLook();
  for (const id of SLIDERS) { $(id).value = 0; $(id).nextElementSibling.value = 0; }
  changed();
});
const resize = () => { for (const r of rows) { r.size = null; r.show(); } showBig(); sizeSoon(); };
$('format').addEventListener('change', resize); $('quality').addEventListener('input', resize);
markLook();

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
  const out = $('out'), todo = rows.filter(r => changes(r.t));
  out.textContent = '';
  if (!todo.length) { out.textContent = rows.length ? 'Pick a look or move a slider first.' : 'Choose some images first.'; return; }
  for (const r of todo) {
    const li = document.createElement('li'); out.append(li);
    try {
      const type = outputType(r.file, $('format').value), blob = await save(r);
      resultItem(li, blob, renameExt(r.file.name, extForType(type)), `${said(r.t)}, ${formatBytes(blob.size)}`, { from: r.file.size });
    } catch (e) { li.textContent = e.message; }
  }
  addDownloadAll(out, 'adjusted-images.zip');
});
