// Wires the change-dpi page: one row per image with the DPI it has now and its print size, and the new DPI and print size updating live. Pick a DPI, or a print size and let each image get the DPI that fits it.
import { loadImage } from '../lib/loadImage.js';
import { imageToBlob } from '../lib/imageToBlob.js';
import { setPngDpi } from '../lib/setPngDpi.js';
import { setJpegDpi } from '../lib/setJpegDpi.js';
import { readDpi } from '../lib/readDpi.js';
import { renameExt } from '../lib/renameExt.js';
import { resultItem } from '../lib/resultItem.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';
import { newCanvas } from '../lib/newCanvas.js';
import { fitSize } from '../lib/fitSize.js';
import { canvasHasAlpha } from '../lib/canvasHasAlpha.js';
import { formatBytes } from '../lib/formatBytes.js';
import { sizeChange } from '../lib/sizeChange.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const clampDpi = n => Math.min(9999, Math.max(1, Math.round(n) || 300));
const num = n => (Math.round(n * 100) / 100).toString();
// "8 x 6 in (20.3 x 15.2 cm)" for a picture of w x h pixels at a DPI.
const print = (w, h, dpi) => `${num(w / dpi)} x ${num(h / dpi)} in (${(w / dpi * 2.54).toFixed(1)} x ${(h / dpi * 2.54).toFixed(1)} cm)`;
// How sharp a print looks at that DPI, for a quick read.
const sharp = dpi => dpi >= 300 ? ['sharp up close', 'good'] : dpi >= 150 ? ['fine from a step back', 'ok'] : ['may look soft up close', 'low'];
let rows = [], scan = 0, timer;

// The file this image becomes at a DPI. PNG and JPG keep their exact pixels; other formats cannot store DPI the same way, so they are converted once to JPG (photos) or PNG.
async function build(r, dpi) {
  if (!r.base) {
    const b = r.bytes, isPng = b[0] === 0x89 && b[1] === 0x50, isJpg = b[0] === 0xff && b[1] === 0xd8;
    // Pictures without see-through parts become JPG (small, and what print shops expect); ones with them become PNG so they stay see-through.
    r.asJpg = isJpg || (!isPng && !canvasHasAlpha(newCanvas(...Object.values(fitSize(r.w, r.h, { maxW: 256, maxH: 256 })), r.img)));
    r.base = isPng || isJpg ? b : new Uint8Array(await (await imageToBlob(r.img, r.asJpg ? 'image/jpeg' : 'image/png', 0.95)).arrayBuffer());
  }
  return r.asJpg ? setJpegDpi(r.base, dpi) : setPngDpi(r.base, dpi);
}
// Works out each new file size a moment after the settings stop changing.
function sizeSoon() {
  clearTimeout(timer);
  timer = setTimeout(async () => {
    for (const r of rows) {
      const dpi = dpiFor(r);
      if (r.sizedAt === dpi) continue;
      const blob = await build(r, dpi).catch(() => null);
      if (!blob || dpiFor(r) !== dpi) continue;
      r.sizedAt = dpi;
      r.weight.replaceChildren(`File size: ${formatBytes(r.file.size)} to ${formatBytes(blob.size)} `, sizeChange(r.file.size, blob.size), r.base !== r.bytes ? ` (saved as ${r.asJpg ? 'JPG' : 'PNG'} to hold the DPI)` : '');
    }
  }, 250);
}

// The settings in the controls right now. Each image keeps its own copy, so a batch can mix DPIs.
const current = () => ({ mode: $('mode').value, dpi: clampDpi(+$('dpi').value), plen: +$('plen').value || 6, punit: $('punit').value });
let sel = null;
// In print size mode, each image gets the DPI that makes its longest side the length asked for.
function dpiFor(r) {
  const t = r.t;
  if (t.mode === 'dpi') return t.dpi;
  return clampDpi(Math.max(r.w, r.h) / (t.plen / (t.punit === 'cm' ? 2.54 : 1)));
}
function show(r) {
  const dpi = dpiFor(r), [word, level] = sharp(dpi);
  r.now.textContent = r.was ? `Now: ${r.was} DPI, prints ${print(r.w, r.h, r.was)}` : 'Now: no DPI stored (most apps assume 72 or 96)';
  r.next.replaceChildren(el('b', { textContent: `New: ${dpi} DPI` }), `, prints ${print(r.w, r.h, dpi)} `, el('span', { className: `dpisharp ${level}`, textContent: word }));
  r.li.classList.toggle('picked', r.tick.checked);
}
const showAll = () => { for (const r of rows) show(r); sizeSoon(); };
const syncAll = () => { const n = rows.filter(r => r.tick.checked).length; $('tickall').checked = n === rows.length; $('tickall').indeterminate = n > 0 && n < rows.length; };
$('tickall').addEventListener('change', () => { for (const r of rows) r.tick.checked = $('tickall').checked; syncAll(); showAll(); });

const syncView = () => { const isDpi = $('mode').value === 'dpi'; $('dpiRow').hidden = !isDpi; $('printRow').hidden = $('printHelp').hidden = isDpi; };
// A settings change goes to the selected image and every ticked one.
function changed() {
  syncView();
  const t = current();
  for (const r of rows) if (r === sel || r.tick.checked) r.t = { ...t };
  showAll();
}
// Selecting an image puts its own settings in the controls.
function select(r) {
  sel = r;
  for (const x of rows) x.li.classList.toggle('on', x === r);
  if (!r) return;
  $('mode').value = r.t.mode; $('dpi').value = r.t.dpi; $('plen').value = r.t.plen; $('punit').value = r.t.punit;
  $('preset').value = [...$('preset').options].some(o => o.value === String(r.t.dpi)) ? String(r.t.dpi) : '';
  syncView();
}
$('mode').addEventListener('change', changed);
$('preset').addEventListener('change', () => { if ($('preset').value) $('dpi').value = $('preset').value; changed(); });
$('dpi').addEventListener('input', () => { $('preset').value = [...$('preset').options].some(o => o.value === $('dpi').value) ? $('dpi').value : ''; changed(); });
for (const id of ['plen', 'punit']) { $(id).addEventListener('input', changed); $(id).addEventListener('change', changed); }

$('files').addEventListener('change', async () => {
  const me = ++scan, list = $('rlist');
  rows = []; sel = null; list.textContent = ''; $('out').textContent = '';
  for (const file of $('files').files) {
    const [img, bytes] = await Promise.all([loadImage(file).catch(() => null), file.arrayBuffer().then(b => new Uint8Array(b))]);
    if (me !== scan) return;
    if (!img) continue;
    const r = { file, img, bytes, t: current(), w: img.naturalWidth, h: img.naturalHeight, was: readDpi(bytes), now: el('span'), next: el('span', { className: 'dpinew' }), weight: el('span', { className: 'rsize', textContent: 'Working out the file size...' }) };
    const thumb = newCanvas(...Object.values(fitSize(r.w, r.h, { maxW: 112, maxH: 112 })), img);
    r.tick = el('input', { type: 'checkbox', checked: true });
    r.li = el('li', { className: 'rrow dpirow' }, thumb, el('span', { className: 'rinfo' }, el('b', { textContent: file.name }), el('span', { textContent: `${r.w} x ${r.h} pixels` }), r.now, r.next, r.weight), el('label', { className: 'rown' }, r.tick, ' Change'));
    r.tick.onchange = () => { syncAll(); show(r); if (r.tick.checked) select(r); };
    r.li.addEventListener('click', e => { if (!e.target.closest('input, label')) select(r); });
    list.append(r.li); rows.push(r); show(r);
  }
  $('rwrap').hidden = !rows.length; $('tickall').parentElement.hidden = $('allhead').hidden = rows.length < 2; syncAll();
  select(rows[0] || null);
  sizeSoon();
  if (!rows.length && $('files').files.length) $('out').textContent = 'Could not read that image.';
});

$('go').addEventListener('click', async () => {
  const out = $('out'); out.textContent = '';
  if (!rows.length) { out.textContent = 'Choose some images first.'; return; }
  for (const r of rows) {
    const li = document.createElement('li'); out.append(li);
    try {
      const dpi = dpiFor(r);
      const blob = await build(r, dpi);
      resultItem(li, blob, renameExt(r.file.name, r.asJpg ? 'jpg' : 'png'), `${r.was ? `${r.was} to ` : ''}${dpi} DPI, ${r.w}x${r.h} pixels, prints at ${print(r.w, r.h, dpi)}`, { from: r.file.size });
    } catch (e) { li.textContent = e.message; }
  }
  addDownloadAll(out, 'images-with-dpi.zip');
});
syncView();
