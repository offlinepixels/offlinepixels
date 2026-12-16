// Wires the compress-image page: one row per picked image with its size before and after, worked out in the background; compress by a quality setting or aim for a file size (for forms with an upload limit); compare original and compressed with a slider and zoom; never hand back a file bigger than the original.
import { loadImage } from '../lib/loadImage.js';
import { canvasToBlob } from '../lib/canvasToBlob.js';
import { encodeAvif } from '../lib/encodeAvif.js';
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
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
let rows = [], scan = 0, timer, sizing = 0, focus = null;

const opts = () => ({
  type: $('format').value, q: Math.min(100, Math.max(1, +$('quality').value || 75)) / 100,
  maxW: +$('maxW').value || 0, target: $('mode').value === 'target' ? Math.round((+$('target').value || 0) * (+$('unit').value)) : 0, shrink: $('shrink').checked,
});
const key = o => JSON.stringify(o);

// Draws the picture at a size and packs it; AVIF goes through the vendored encoder, since browsers cannot save AVIF.
async function pack(img, type, q, w, h) {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), ctx = c.getContext('2d');
  if (type === 'image/jpeg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); } // see-through parts turn white, not black
  ctx.imageSmoothingQuality = 'high'; ctx.drawImage(img, 0, 0, w, h);
  const blob = type === 'image/avif' ? await encodeAvif(c, q, 7) : await canvasToBlob(c, type, q);
  c.width = 0;
  return blob;
}
// One picture's result under the settings: by quality, or the best quality that fits the size aimed for (making it smaller in pixels too when allowed).
async function compress(r, o) {
  const W = r.img.naturalWidth, H = r.img.naturalHeight, k0 = o.maxW && o.maxW < W ? o.maxW / W : 1;
  let w = Math.max(1, Math.round(W * k0)), h = Math.max(1, Math.round(H * k0));
  if (!o.target) return { blob: await pack(r.img, o.type, o.q, w, h), q: o.q, w, h };
  // Already small enough, in the same format and width: nothing to do.
  if (r.file.size <= o.target && k0 === 1) return { blob: r.file, q: 1, w, h, kept: true };
  // When fewer pixels are allowed, quality stays at 40 or more (lower looks blotchy) and the picture gets smaller instead.
  const floor = o.shrink ? 0.4 : 0.05;
  for (let tries = 0; tries < 6; tries++) {
    let lo = floor, hi = 0.95, best = null, smallest = null;
    for (let i = 0; i < 7; i++) {
      const q = (lo + hi) / 2, blob = await pack(r.img, o.type, q, w, h);
      if (!smallest || blob.size < smallest.blob.size) smallest = { blob, q };
      if (blob.size <= o.target) { best = { blob, q }; lo = q; } else hi = q;
    }
    if (best) return { ...best, w, h };
    if (!o.shrink) return { ...smallest, w, h, missed: true };
    // Still too big at low quality: fewer pixels, then try again.
    const k = Math.max(0.3, Math.sqrt(o.target / smallest.blob.size) * 0.9);
    w = Math.max(1, Math.round(w * k)); h = Math.max(1, Math.round(h * k));
  }
  const blob = await pack(r.img, o.type, 0.5, w, h);
  return { blob, q: 0.5, w, h, missed: blob.size > o.target };
}

function makeRow(file, img) {
  const r = { file, img, res: null, thumb: el('canvas') };
  const k = Math.min(1, 112 / Math.max(img.naturalWidth, img.naturalHeight));
  r.thumb.width = Math.max(1, Math.round(img.naturalWidth * k)); r.thumb.height = Math.max(1, Math.round(img.naturalHeight * k));
  r.thumb.getContext('2d').drawImage(img, 0, 0, r.thumb.width, r.thumb.height);
  const weight = el('span', { className: 'rsize' }), dims = el('span', { className: 'rdims' }), note = el('span', { className: 'rnote' });
  r.tick = el('input', { type: 'checkbox', checked: true });
  const cmp = el('button', { type: 'button', className: 'cmpbtn', textContent: 'Compare' });
  cmp.onclick = e => { e.stopPropagation(); showCompare(r); };
  r.li = el('li', { className: 'rrow' }, r.thumb, el('span', { className: 'rinfo' }, el('b', { textContent: file.name }), dims, weight, note), cmp, el('label', { className: 'rown' }, r.tick, ' Compress'));
  r.show = () => {
    const res = r.res, W = img.naturalWidth, H = img.naturalHeight;
    dims.textContent = res && (res.w !== W) ? `${W} x ${H} to ${res.w} x ${res.h}` : `${W} x ${H}`;
    const bigger = res && !res.kept && res.blob.size >= file.size;
    weight.replaceChildren(...(res ? [`${formatBytes(file.size)} to ${formatBytes(res.blob.size)} `, sizeChange(file.size, res.blob.size)] : busy(`${formatBytes(file.size)}, working out the new size...`)));
    note.textContent = !res ? '' : res.kept ? `Already under ${formatBytes(opts().target)}: you will get the original back.` : bigger ? 'Already well packed: you will get the original back.' : res.missed ? `Could not get under ${formatBytes(opts().target)} at this width. Allow making it smaller in pixels, or pick WebP or AVIF.` : opts().target ? `Quality ${Math.round(res.q * 100)} fits.` : '';
    note.className = `rnote${bigger || res?.missed ? ' warn' : ''}`;
    r.li.classList.toggle('picked', r.tick.checked); r.li.classList.toggle('on', focus === r);
  };
  r.tick.onchange = () => { r.show(); syncAll(); summary(); };
  r.li.addEventListener('click', e => { if (!e.target.closest('input, label, button')) { r.tick.checked = !r.tick.checked; r.tick.onchange(); } });
  return r;
}
const syncAll = () => { const n = rows.filter(r => r.tick.checked).length; $('tickall').checked = n === rows.length; $('tickall').indeterminate = n > 0 && n < rows.length; $('go').disabled = rows.length > 0 && !n; };
$('tickall').addEventListener('change', () => { for (const r of rows) { r.tick.checked = $('tickall').checked; r.show(); } syncAll(); summary(); });

// The total for the ticked pictures, once all their sizes are known.
function summary() {
  const on = rows.filter(r => r.tick.checked), sum = $('csum');
  if (!on.length) { sum.textContent = ''; return; }
  const before = on.reduce((s, r) => s + r.file.size, 0);
  if (on.some(r => !r.res)) { sum.replaceChildren(el('strong', { textContent: `${plural(on.length, 'image')}, ${formatBytes(before)}.` }), ' ', el('span', {}, ...busy('Working out the new sizes...'))); return; }
  const after = on.reduce((s, r) => s + Math.min(r.file.size, r.res.blob.size), 0);
  sum.replaceChildren(el('strong', { textContent: `${plural(on.length, 'image')}: ${formatBytes(before)} to ${formatBytes(after)} ` }), sizeChange(before, after));
}

// Works out every picture's result one by one in the background, and again after each change; Compress then reuses them.
function sizeSoon() {
  clearTimeout(timer);
  const me = ++sizing, o = opts(), k = key(o);
  for (const r of rows) if (r.key !== k) { r.res = null; r.show(); }
  summary();
  timer = setTimeout(async () => {
    for (const r of rows.slice(0, 60)) {
      if (r.key === k && r.res) continue;
      const res = await compress(r, o).catch(() => null);
      if (me !== sizing) return;
      r.res = res; r.key = k; r.show(); summary();
      if (focus === r) drawCompare();
    }
  }, 400);
}

// Compare: the original under the compressed one, with a slider to move the line between them, and zoom to look closely.
const cmpBox = $('cmpbox'), before = $('cmpbefore'), after = $('cmpafter'), zoom = addZoom($('cmpstage'));
let afterUrl = null;
function showCompare(r) { focus = r; for (const x of rows) x.show(); $('cmpview').hidden = false; zoom.reset(); drawCompare(); $('cmpview').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
function drawCompare() {
  const r = focus; if (!r) return;
  const W = r.img.naturalWidth, H = r.img.naturalHeight, k = Math.min(1, 2400 / Math.max(W, H));
  before.width = Math.round(W * k); before.height = Math.round(H * k);
  before.getContext('2d').drawImage(r.img, 0, 0, before.width, before.height);
  // Tall pictures stay within the screen height.
  $('cmpstage').style.aspectRatio = `${W} / ${H}`; $('cmpstage').style.width = `min(100%, ${(60 * W / H).toFixed(2)}vh)`; $('cmpstage').style.margin = '0 auto';
  if (afterUrl) URL.revokeObjectURL(afterUrl);
  afterUrl = r.res ? URL.createObjectURL(r.res.blob) : null;
  after.hidden = !afterUrl; if (afterUrl) after.src = afterUrl;
  $('cmpleft').textContent = `Original, ${formatBytes(r.file.size)}`;
  $('cmpright').textContent = r.res ? `Compressed, ${formatBytes(r.res.blob.size)}${opts().target ? `, quality ${Math.round(r.res.q * 100)}` : ''}` : 'Compressed: working...';
  $('cmpname').textContent = r.file.name;
}
$('cmpline').addEventListener('input', () => { cmpBox.style.setProperty('--cut', `${$('cmpline').value}%`); });
$('cmpclose').addEventListener('click', () => { focus = null; $('cmpview').hidden = true; for (const r of rows) r.show(); });

// Settings: quality or a size to aim for.
function modeChanged() { const t = $('mode').value === 'target'; $('qualityRow').hidden = t; $('targetRow').hidden = !t; sizeSoon(); }
$('mode').addEventListener('change', modeChanged);
$('quality').addEventListener('input', () => { $('qv').textContent = $('quality').value; clearTimeout(sizeSoon.t); sizeSoon.t = setTimeout(sizeSoon, 250); });
for (const id of ['format', 'maxW', 'target', 'unit', 'shrink']) $(id).addEventListener('input', () => { clearTimeout(sizeSoon.t); sizeSoon.t = setTimeout(sizeSoon, 300); });
$('format').addEventListener('input', () => { $('avifnote').hidden = $('format').value !== 'image/avif'; });

$('files').addEventListener('change', async () => {
  const me = ++scan, list = $('rlist');
  $('out').textContent = ''; rows = []; list.textContent = ''; focus = null; $('cmpview').hidden = true;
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
  const todo = rows.filter(r => r.tick.checked), o = opts(), k = key(o);
  if (!todo.length) { out.textContent = rows.length ? 'Tick at least one image.' : 'Choose some images first.'; return; }
  clearTimeout(timer); sizing++; // the background sizing stops; finished results are reused
  const go = $('go'), label = go.innerHTML, items = todo.map(r => { const li = el('li', { className: 'busy', textContent: `Waiting: ${r.file.name}` }); out.append(li); return li; });
  go.disabled = true; go.setAttribute('aria-busy', 'true');
  for (const [i, r] of todo.entries()) {
    const li = items[i];
    go.replaceChildren(...busy(`Compressing ${i + 1} of ${todo.length}...`));
    li.replaceChildren(...busy(`Compressing ${r.file.name}...`));
    try {
      if (r.key !== k || !r.res) { r.res = await compress(r, o); r.key = k; r.show(); }
      li.className = ''; li.textContent = '';
      // A result bigger than the original is no use: hand back the original instead, and say so.
      if (r.res.kept || r.res.blob.size >= r.file.size) resultItem(li, r.file, r.file.name, `${formatBytes(r.file.size)}. ${r.res.kept ? `Already under ${formatBytes(o.target)}` : 'This picture was already well packed'}, so this is the original.`);
      else resultItem(li, r.res.blob, renameExt(r.file.name, extForType(o.type)), `${r.res.w} x ${r.res.h}, ${formatBytes(r.file.size)} to ${formatBytes(r.res.blob.size)}${o.target ? `, quality ${Math.round(r.res.q * 100)}` : ''}`, { from: r.file.size });
    } catch (e) { li.className = ''; li.textContent = e.message; }
  }
  go.innerHTML = label; go.removeAttribute('aria-busy'); go.disabled = false;
  summary();
  addDownloadAll(out, 'compressed-images.zip');
});
