// Wires the single format pages (jpg-to-png and so on): one row per picked image with its new file size and a Convert tick box, then re-encode the ticked ones and list download links.
import { loadImage } from '../lib/loadImage.js';
import { imageToBlob } from '../lib/imageToBlob.js';
import { extForType } from '../lib/extForType.js';
import { readQuality } from '../lib/readQuality.js';
import { renameExt } from '../lib/renameExt.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';
import { sizeChange } from '../lib/sizeChange.js';
import { encodeAvif } from '../lib/encodeAvif.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const busy = text => [el('span', { className: 'spin', ariaHidden: 'true' }), text];
const type = () => $('format').value, quality = () => $('quality') ? readQuality($('quality')) : 0.92;
// Browsers cannot save AVIF from a canvas, so AVIF goes through the vendored encoder.
const avif = () => type() === 'image/avif';
const save = r => avif() ? encodeAvif(drawn(r.img, 1), quality()) : imageToBlob(r.img, type(), quality());
function drawn(img, k) {
  const c = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(img.naturalWidth * k)), height: Math.max(1, Math.round(img.naturalHeight * k)) });
  const ctx = c.getContext('2d'); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(img, 0, 0, c.width, c.height);
  return c;
}
// AVIF is slow to pack, so a big picture's size estimate packs four full size samples from across it (one 512 pixel square) and scales the bytes up to the whole picture.
async function guess(r) {
  const W = r.img.naturalWidth, H = r.img.naturalHeight;
  if (!avif() || W * H <= 512 * 512 * 1.5) return { size: (await save(r)).size };
  const c = Object.assign(document.createElement('canvas'), { width: 512, height: 512 }), ctx = c.getContext('2d');
  const t = Math.min(256, W / 2, H / 2);
  for (const [fx, fy, dx, dy] of [[0.25, 0.25, 0, 0], [0.75, 0.25, 256, 0], [0.25, 0.75, 0, 256], [0.75, 0.75, 256, 256]]) ctx.drawImage(r.img, W * fx - t / 2, H * fy - t / 2, t, t, dx, dy, 256, 256);
  const sample = await encodeAvif(c, quality(), 8);
  return { size: Math.round(sample.size * (W * H) / (512 * 512)), about: true };
}
let rows = [], scan = 0, timer, sizing = 0;

function makeRow(file, img) {
  const r = { file, img, size: null, thumb: el('canvas') };
  const k = Math.min(1, 112 / Math.max(img.naturalWidth, img.naturalHeight));
  r.thumb.width = Math.max(1, Math.round(img.naturalWidth * k)); r.thumb.height = Math.max(1, Math.round(img.naturalHeight * k));
  r.thumb.getContext('2d').drawImage(img, 0, 0, r.thumb.width, r.thumb.height);
  const weight = el('span', { className: 'rsize' });
  r.tick = el('input', { type: 'checkbox', checked: true });
  r.li = el('li', { className: 'rrow' }, r.thumb, el('span', { className: 'rinfo' }, el('b', { textContent: file.name }), el('span', { className: 'rdims', textContent: `${img.naturalWidth} x ${img.naturalHeight}` }), weight), el('label', { className: 'rown' }, r.tick, ' Convert'));
  r.show = () => {
    weight.replaceChildren(...(r.size ? [`${formatBytes(file.size)} to ${r.about ? 'about ' : ''}${formatBytes(r.size)} `, sizeChange(file.size, r.size)] : busy(`${formatBytes(file.size)}, working out the new size...`)));
    r.li.classList.toggle('picked', r.tick.checked);
  };
  r.tick.onchange = () => { r.show(); syncAll(); };
  r.li.addEventListener('click', e => { if (!e.target.closest('input, label')) { r.tick.checked = !r.tick.checked; r.tick.onchange(); } });
  return r;
}
const syncAll = () => { const n = rows.filter(r => r.tick.checked).length; $('tickall').checked = n === rows.length; $('tickall').indeterminate = n > 0 && n < rows.length; $('go').disabled = rows.length > 0 && !n; };
$('tickall').addEventListener('change', () => { for (const r of rows) { r.tick.checked = $('tickall').checked; r.show(); } syncAll(); });

// New file sizes are worked out one by one in the background, again when the quality changes.
function sizeSoon() {
  clearTimeout(timer);
  timer = setTimeout(async () => {
    const me = ++sizing;
    for (const r of rows.slice(0, 40)) {
      const g = await guess(r).catch(() => null);
      if (me !== sizing) return;
      r.size = g?.size || null; r.about = g?.about; r.show();
    }
  }, 400);
}
$('quality')?.addEventListener('input', () => { for (const r of rows) { r.size = null; r.show(); } sizeSoon(); });

$('files').addEventListener('change', async () => {
  const me = ++scan, list = $('rlist');
  $('out').textContent = ''; rows = []; list.textContent = '';
  for (const file of $('files').files) {
    const img = await loadImage(file).catch(() => null);
    if (me !== scan) return;
    if (!img) { $('out').append(el('li', { textContent: `Could not read ${file.name}.` })); continue; }
    const r = makeRow(file, img); rows.push(r); list.append(r.li); r.show();
  }
  $('rwrap').hidden = !rows.length; $('tickall').parentElement.hidden = rows.length < 2; syncAll();
  sizeSoon();
});

$('go').addEventListener('click', async () => {
  const out = $('out'); out.textContent = '';
  const todo = rows.filter(r => r.tick.checked);
  clearTimeout(timer); sizing++; // stop working out sizes, so the real files are not kept waiting
  if (!todo.length) { out.textContent = rows.length ? 'Tick at least one image.' : 'Choose some images first.'; return; }
  $('go').disabled = true;
  // Every file gets its row at once, so the visitor sees the whole queue; the button counts along.
  const go = $('go'), label = go.innerHTML, items = todo.map(r => { const li = el('li', { className: 'busy', textContent: `Waiting: ${r.file.name}` }); out.append(li); return li; });
  go.setAttribute('aria-busy', 'true');
  for (const [i, r] of todo.entries()) {
    const li = items[i];
    go.replaceChildren(...busy(`Converting ${i + 1} of ${todo.length}...`));
    li.replaceChildren(...busy(`Converting ${r.file.name}...`));
    try {
      const blob = await save(r);
      li.className = ''; li.textContent = '';
      resultItem(li, blob, renameExt(r.file.name, extForType(type())), `${formatBytes(r.file.size)} to ${formatBytes(blob.size)}`, { from: r.file.size });
    } catch (e) { li.className = ''; li.textContent = e.message; }
  }
  go.innerHTML = label; go.removeAttribute('aria-busy');
  $('go').disabled = false;
  addDownloadAll(out, 'converted-images.zip');
});
