// Wires the png-to-svg page: one row per picked image with a Convert tick box, and a zoomable preview of the selected one as SVG (or the original, to compare). Tracing is slow, so each result is kept and reused by the preview, the file sizes, and the download.
import { loadImage } from '../lib/loadImage.js';
import { traceSvg } from '../lib/traceSvg.js';
import { embedSvg } from '../lib/embedSvg.js';
import { renameExt } from '../lib/renameExt.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';
import { sizeChange } from '../lib/sizeChange.js';
import { addZoom } from '../lib/addZoom.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const busy = text => [el('span', { className: 'spin', ariaHidden: 'true' }), text];
const current = () => ({ mode: $('mode').value, colors: +$('colors').value, detail: +$('detail').value });
const DETAIL = { 0.5: 'smooth', 1: 'normal detail', 2: 'fine detail' };
const said = t => t.mode === 'embed' ? 'Exact pixels inside an SVG' : `Traced, ${t.colors} colors, ${DETAIL[t.detail]}`;
let rows = [], sel = null, scan = 0, timer, sizing = 0, showing = 'svg';

function drawn(img) {
  const c = Object.assign(document.createElement('canvas'), { width: img.naturalWidth, height: img.naturalHeight });
  c.getContext('2d').drawImage(img, 0, 0); return c;
}
// One result per image and setting, started once and shared.
function svgOf(r) {
  const key = JSON.stringify(r.t);
  if (r.key !== key) { r.key = key; r.job = (r.t.mode === 'embed' ? embedSvg(drawn(r.img), r.file) : traceSvg(drawn(r.img), r.t.colors, r.t.detail)).then(b => (r.size = b.size, b)); r.size = null; }
  return r.job;
}

function makeRow(file, img) {
  const r = { file, img, t: current(), size: null, thumb: el('canvas') };
  const k = Math.min(1, 112 / Math.max(img.naturalWidth, img.naturalHeight));
  r.thumb.width = Math.max(1, Math.round(img.naturalWidth * k)); r.thumb.height = Math.max(1, Math.round(img.naturalHeight * k));
  r.thumb.getContext('2d').drawImage(img, 0, 0, r.thumb.width, r.thumb.height);
  const what = el('span', { className: 'rdims' }), weight = el('span', { className: 'rsize' });
  r.tick = el('input', { type: 'checkbox', checked: true });
  r.li = el('li', { className: 'rrow' }, r.thumb, el('span', { className: 'rinfo' }, el('b', { textContent: file.name }), what, weight), el('label', { className: 'rown' }, r.tick, ' Convert'));
  r.show = () => {
    what.textContent = said(r.t);
    weight.replaceChildren(...(r.size ? [`${formatBytes(file.size)} to ${formatBytes(r.size)} `, sizeChange(file.size, r.size)] : busy(r.t.mode === 'embed' ? 'Working out the size...' : 'Tracing...')));
    r.li.classList.toggle('picked', r.tick.checked);
  };
  r.tick.onchange = () => { r.show(); syncAll(); if (r.tick.checked) select(r); };
  r.li.addEventListener('click', e => { if (!e.target.closest('input, label')) select(r); });
  return r;
}
const syncAll = () => { const n = rows.filter(r => r.tick.checked).length; $('tickall').checked = n === rows.length; $('tickall').indeterminate = n > 0 && n < rows.length; $('go').disabled = rows.length > 0 && !n; };
$('tickall').addEventListener('change', () => { for (const r of rows) { r.tick.checked = $('tickall').checked; r.show(); } syncAll(); });

// The selected image shows large, as SVG or as the original; zooming shows how sharp the traced edges stay.
const view = $('svgview'), pic = view.querySelector('img'), info = view.querySelector('p'), wait = view.querySelector('.tracing');
const zoom = addZoom(pic);
let url;
function select(r) {
  if (r !== sel) zoom.reset();
  sel = r;
  for (const x of rows) x.li.classList.toggle('on', x === r);
  view.hidden = !r;
  if (!r) return;
  $('mode').value = r.t.mode; $('colors').value = r.t.colors; $('colors').nextElementSibling.value = r.t.colors; $('detail').value = r.t.detail;
  syncView(); showBig();
}
async function showBig() {
  const r = sel; if (!r) return;
  info.textContent = `${said(r.t)}${rows.length > 1 ? `, image ${rows.indexOf(r) + 1} of ${rows.length}` : ''}`;
  pic.style.setProperty('--ar', `${r.img.naturalWidth} / ${r.img.naturalHeight}`); // a traced SVG has no size of its own, so the box keeps the picture's shape
  if (showing === 'original') { wait.hidden = true; setPic(r.file); return; }
  wait.hidden = false;
  const blob = await svgOf(r).catch(() => null);
  if (r !== sel || showing !== 'svg') return;
  wait.hidden = true;
  if (blob) setPic(blob); else info.textContent = 'Could not trace this image.';
}
function setPic(blob) { if (url) URL.revokeObjectURL(url); pic.src = url = URL.createObjectURL(blob); }
for (const b of view.querySelectorAll('[data-show]')) b.addEventListener('click', () => {
  showing = b.dataset.show;
  for (const x of view.querySelectorAll('[data-show]')) x.setAttribute('aria-pressed', x === b);
  showBig();
});
const syncView = () => { $('colorsRow').hidden = $('detailRow').hidden = $('mode').value === 'embed'; };

// A change goes to the selected image and every ticked one; the selected one is traced first, the rest after.
function changed() {
  syncView();
  const t = current();
  for (const r of rows) if (r === sel || r.tick.checked) r.t = { ...t };
  for (const r of rows) r.show();
  showBig(); sizeSoon();
}
function sizeSoon() {
  clearTimeout(timer);
  timer = setTimeout(async () => {
    const me = ++sizing;
    for (const r of [sel, ...rows.filter(x => x !== sel)].filter(Boolean).slice(0, 24)) {
      await svgOf(r).catch(() => null);
      if (me !== sizing) return;
      r.show();
    }
  }, 300);
}
$('colors').addEventListener('input', () => { $('colors').nextElementSibling.value = $('colors').value; });
for (const id of ['mode', 'colors', 'detail']) $(id).addEventListener('change', changed);
syncView();

$('files').addEventListener('change', async () => {
  const me = ++scan, list = $('rlist');
  $('out').textContent = ''; rows = []; sel = null; list.textContent = '';
  for (const file of $('files').files) {
    const img = await loadImage(file).catch(() => null);
    if (me !== scan) return;
    if (!img) { $('out').append(el('li', { textContent: `Could not read ${file.name}.` })); continue; }
    const r = makeRow(file, img); rows.push(r); list.append(r.li); r.show();
  }
  $('rwrap').hidden = !rows.length; $('tickall').parentElement.hidden = $('allhead').hidden = rows.length < 2; syncAll();
  select(rows[0] || null);
  sizeSoon();
});

$('go').addEventListener('click', async () => {
  const out = $('out'); out.textContent = '';
  const todo = rows.filter(r => r.tick.checked);
  if (!todo.length) { out.textContent = rows.length ? 'Tick at least one image.' : 'Choose some images first.'; return; }
  const go = $('go'), label = go.innerHTML, items = todo.map(r => { const li = el('li', { className: 'busy', textContent: `Waiting: ${r.file.name}` }); out.append(li); return li; });
  go.disabled = true; go.setAttribute('aria-busy', 'true');
  for (const [i, r] of todo.entries()) {
    const li = items[i];
    go.replaceChildren(...busy(`Converting ${i + 1} of ${todo.length}...`));
    li.replaceChildren(...busy(`${r.t.mode === 'embed' ? 'Converting' : 'Tracing'} ${r.file.name}...`));
    try {
      const blob = await svgOf(r);
      li.className = ''; li.textContent = ''; r.show();
      resultItem(li, blob, renameExt(r.file.name, 'svg'), `${said(r.t)}, ${formatBytes(r.file.size)} to ${formatBytes(blob.size)}`, { from: r.file.size });
    } catch (e) { li.className = ''; li.textContent = e.message; }
  }
  go.innerHTML = label; go.removeAttribute('aria-busy'); go.disabled = false;
  addDownloadAll(out, 'svg-images.zip');
});
