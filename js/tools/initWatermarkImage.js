// Wires the watermark-image page: one row per picked image with a Watermark tick box and a live preview of the selected one. The settings apply to the selected image and every ticked one; each image keeps the watermark it was given.
import { loadImage } from '../lib/loadImage.js';
import { watermarkImageToBlob } from '../lib/watermarkImageToBlob.js';
import { drawWatermark } from '../lib/drawWatermark.js';
import { outputType } from '../lib/outputType.js';
import { renameExt } from '../lib/renameExt.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';
import { sizeChange } from '../lib/sizeChange.js';
import { newCanvas } from '../lib/newCanvas.js';
import { fitSize } from '../lib/fitSize.js';
import { readQuality } from '../lib/readQuality.js';
import { keepForTab } from '../lib/keepForTab.js';
import { takeKept } from '../lib/takeKept.js';
import { setInputFiles } from '../lib/setInputFiles.js';
import { watermarkFonts, fontFamily, fontString } from '../lib/watermarkFonts.js';
import { track } from '../lib/track.js';
import { addZoom } from '../lib/addZoom.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const WHERE = { 'bottom-right': 'bottom right', 'bottom-left': 'bottom left', 'top-right': 'top right', 'top-left': 'top left', 'middle-center': 'center', tile: 'repeated across', custom: 'moved by hand' };
let logo = null, logoName = '';
const kind = () => $('kind').value;
const current = () => ({ kind: kind(), text: $('text').value.trim(), logo, logoName, font: $('font').value || 'System', bold: $('bold').value !== '0', italic: $('italic').value === '1', x: +$('posx').value, y: +$('posy').value, where: $('where').value, opacity: +$('opacity').value / 100, sizePct: +$('size').value, color: $('color').value });
const has = t => t.kind === 'logo' ? !!t.logo : !!t.text;
const style = t => [t.font && t.font !== 'System' && t.font, t.italic && 'italic'].filter(Boolean).join(' ');
const said = t => !has(t) ? 'no watermark' : `${t.kind === 'logo' ? 'logo' : `"${t.text}"${style(t) ? ` in ${style(t)}` : ''}`}, ${WHERE[t.where]}`;
let rows = [], sel = null, scan = 0, timer, sizing = 0;

// A small copy of the picture with its watermark drawn at the same proportions as the saved file.
function paint(canvas, r, max) {
  const { width, height } = fitSize(r.img.naturalWidth, r.img.naturalHeight, { maxW: max, maxH: max });
  const w = Math.min(width, r.img.naturalWidth), h = Math.min(height, r.img.naturalHeight);
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d'); ctx.drawImage(r.img, 0, 0, w, h);
  return drawWatermark(ctx, w, h, r.t);
}

function makeRow(file, img) {
  const r = { file, img, t: current(), size: null, thumb: el('canvas') };
  const what = el('span', { className: 'rdims' }), weight = el('span', { className: 'rsize' });
  r.tick = el('input', { type: 'checkbox', checked: true });
  r.li = el('li', { className: 'rrow' }, r.thumb, el('span', { className: 'rinfo' }, el('b', { textContent: file.name }), what, weight), el('label', { className: 'rown' }, r.tick, ' Watermark'));
  r.show = () => {
    what.textContent = said(r.t);
    weight.replaceChildren(...(r.size && has(r.t) ? [sizeChange(file.size, r.size)] : []));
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
const view = $('markview'), big = view.querySelector('canvas'), info = view.querySelector('p:not(.draghint)'), weight = view.querySelector('.weight');
// A pointer on the watermark drags it. At normal size a drag anywhere moves it; zoomed in, a drag off the watermark moves the picture instead.
function onMark(e) {
  if (!sel || !has(sel.t) || !spot) return false;
  if (zoom.scale() === 1 || sel.t.where === 'tile') return zoom.scale() === 1;
  const b = big.getBoundingClientRect(), fx = (e.clientX - b.left) / b.width, fy = (e.clientY - b.top) / b.height;
  return Math.abs(fx - spot.x) <= spot.bw / 2 + 0.02 && Math.abs(fy - spot.y) <= spot.bh / 2 + 0.02;
}
// Zooming in redraws the preview sharper, up to the photo's full size.
let detail = 900;
const zoom = addZoom(big, { owns: onMark, onDetail: z => { const d = Math.min(4000, Math.round(900 * z)); if (d !== detail) { detail = d; showBig(); } } });
function select(r) {
  if (r !== sel) zoom.reset();
  sel = r;
  for (const x of rows) x.li.classList.toggle('on', x === r);
  view.hidden = !r;
  if (!r) return;
  $('kind').value = r.t.kind; syncKind(); $('text').value = r.t.text;
  $('font').value = r.t.font; $('bold').value = r.t.bold ? '1' : '0'; $('italic').value = r.t.italic ? '1' : '0'; markFonts();
  $('where').value = r.t.where; $('posx').value = r.t.x; $('posy').value = r.t.y; $('size').value = r.t.sizePct; $('opacity').value = Math.round(r.t.opacity * 100); $('color').value = r.t.color;
  showBig();
}
let spot = null;
function showBig() {
  if (!sel) return;
  spot = paint(big, sel, drag ? 900 : detail);
  info.textContent = `${said(sel.t)[0].toUpperCase() + said(sel.t).slice(1)}${rows.length > 1 ? `, image ${rows.indexOf(sel) + 1} of ${rows.length}` : ''}`;
  weight.replaceChildren(...(!has(sel.t) ? [] : sel.size ? [`File size: ${formatBytes(sel.file.size)} to ${formatBytes(sel.size)} `, sizeChange(sel.file.size, sel.size)] : ['Working out the file size...']));
}
// Drag the watermark on the preview with a mouse or a finger. The drag moves it from where it is now; a tiled watermark slides its whole pattern.
let drag = null;
big.addEventListener('pointerdown', e => {
  if (!onMark(e)) return;
  e.preventDefault(); big.setPointerCapture(e.pointerId);
  const box = big.getBoundingClientRect();
  drag = { sx: e.clientX, sy: e.clientY, x: spot.x, y: spot.y, w: box.width, h: box.height, bw: Math.min(1, spot.bw) / 2, bh: Math.min(1, spot.bh) / 2 };
  if (sel.t.where !== 'tile') { sel.t.where = 'custom'; $('where').value = 'custom'; }
  big.classList.add('dragging');
});
big.addEventListener('pointermove', e => {
  if (!drag) return;
  if (zoom.pinching()) { drop(); return; } // a second finger means a pinch, not a drag
  // The whole watermark stays on the picture.
  const clamp = (v, half) => Math.min(1 - half, Math.max(half, v));
  sel.t.x = clamp(drag.x + (e.clientX - drag.sx) / drag.w, drag.bw); sel.t.y = clamp(drag.y + (e.clientY - drag.sy) / drag.h, drag.bh);
  showBig();
});
const drop = () => {
  if (!drag) return;
  drag = null; big.classList.remove('dragging');
  // Only now does the new spot go to the ticked images too, so dragging stays smooth.
  $('posx').value = sel.t.x.toFixed(4); $('posy').value = sel.t.y.toFixed(4);
  for (const id of ['posy', 'posx', 'where']) $(id).dispatchEvent(new Event('change', { bubbles: true }));
  track('watermark_drag', { where: sel.t.where });
};
big.addEventListener('pointerup', drop); big.addEventListener('pointercancel', drop);
// The format to save in: the one chosen, or the original's when the browser can write it (JPG for HEIC, PNG for the rest).
const fmtFor = r => $('format').value || { 'image/jpeg': 'jpeg', 'image/webp': 'webp' }[outputType(r.file, '')] || 'png';
const EXT = { jpeg: 'jpg', png: 'png', webp: 'webp', avif: 'avif', gif: 'gif', bmp: 'bmp', tiff: 'tiff' };
const lossy = r => /jpeg|webp|avif/.test(fmtFor(r));
const syncQualityRow = () => { $('qualityRow').hidden = rows.length ? !rows.some(lossy) : /png|gif|bmp|tiff/.test($('format').value); };

// A settings change goes to the selected image and every ticked one, then the new file sizes are worked out a moment later.
function changed() {
  const t = current();
  if (t.kind === 'text' && t.text) document.fonts.load(fontString(t, 40), t.text).catch(() => {});
  for (const r of rows) if (r === sel || r.tick.checked) r.t = { ...t };
  for (const r of rows) { r.size = null; r.show(); }
  showBig();
  sizeSoon();
}
function sizeSoon() {
  clearTimeout(timer);
  timer = setTimeout(async () => {
    const me = ++sizing;
    for (const r of rows.filter(x => has(x.t)).slice(0, 24)) {
      await fontReady(r.t);
      const blob = await watermarkImageToBlob(r.img, fmtFor(r), readQuality($('quality')), r.t).catch(() => null);
      if (me !== sizing) return;
      r.size = blob?.size || null; r.show();
      if (r === sel) showBig();
    }
  }, 500);
}
// Text and logo watermarks show different controls; the size means text height for text and width for a logo.
function syncKind() {
  const isLogo = kind() === 'logo';
  $('textRow').hidden = $('colorRow').hidden = isLogo; $('logoRow').hidden = !isLogo;
  $('sizeLabel').textContent = isLogo ? 'Size (percent of image width)' : 'Size (percent of image)';
  $('fontbtn').classList.toggle('off', isLogo);
}

// Fonts: a pull tab on the right edge opens a drawer with Bold, Italic, and a tile per free font showing the watermark text in it.
const fontReady = t => t.kind === 'text' && t.text ? document.fonts.load(fontString(t, 40), t.text).catch(() => {}) : Promise.resolve();
const drawer = $('fontdrawer'), tab = $('fontbtn');
const fontTiles = watermarkFonts.map(f => {
  const sample = el('span', { className: 'fsample' });
  const btn = el('button', { type: 'button', className: 'ftile' }, sample, el('small', { textContent: `${f.name}, ${f.look.toLowerCase()}` }));
  btn.onclick = () => {
    $('font').value = f.name; fire($('font'));
    markFonts(); drawer.close();
    track('watermark_font', { font: f.name });
  };
  $('fonttiles').append(btn);
  return { f, btn, sample };
});
const fire = input => input.dispatchEvent(new Event('change', { bubbles: true }));
function markFonts() {
  const bold = $('bold').value !== '0', italic = $('italic').value === '1', words = $('text').value.trim() || 'Your watermark';
  for (const t of fontTiles) {
    t.btn.setAttribute('aria-pressed', t.f.name === $('font').value);
    if (drawer.open) { t.sample.style.fontFamily = fontFamily(t.f.name); t.sample.textContent = words; }
    t.sample.style.fontWeight = bold ? 700 : 400; t.sample.style.fontStyle = italic ? 'italic' : 'normal';
  }
  $('boldbtn').setAttribute('aria-pressed', bold); $('italicbtn').setAttribute('aria-pressed', italic);
  const aa = el('span', { className: 'fontaa', textContent: 'Aa' });
  aa.style.fontFamily = fontFamily($('font').value); aa.style.fontStyle = italic ? 'italic' : 'normal';
  tab.replaceChildren(aa, el('span', { className: 'rtlabel', textContent: $('font').value === 'System' ? 'Font' : $('font').value }));
  tab.setAttribute('aria-label', `Font: ${$('font').value}${bold ? ', bold' : ''}${italic ? ', italic' : ''}. Open the list`);
}
for (const [id, btn] of [['bold', 'boldbtn'], ['italic', 'italicbtn']]) $(btn).onclick = () => {
  $(id).value = $(id).value === '1' ? '0' : '1'; fire($(id)); markFonts();
  track('watermark_font', { [id]: $(id).value === '1' });
};
const openFonts = () => { if (!drawer.open) { drawer.showModal(); markFonts(); drawer.querySelector('.ftile[aria-pressed=true]')?.focus(); } };
let pullX = null;
tab.onclick = () => { if (!drawer.open) track('font_drawer_open', { how: 'tap' }); openFonts(); };
tab.addEventListener('pointerdown', e => { pullX = e.clientX; });
tab.addEventListener('pointermove', e => { if (pullX !== null && pullX - e.clientX > 24) { pullX = null; track('font_drawer_open', { how: 'drag' }); openFonts(); } });
addEventListener('pointerup', () => { pullX = null; });
// The tab shows only while the tool is on screen, so it does not follow you into the reading below.
new IntersectionObserver(([e]) => tab.classList.toggle('away', !e.isIntersecting)).observe(document.querySelector('main.tool .box'));
drawer.querySelector('.drawerclose').onclick = () => drawer.close();
drawer.addEventListener('click', e => { if (e.target === drawer) drawer.close(); });
for (const id of ['font', 'bold', 'italic']) $(id).addEventListener('change', () => { markFonts(); changed(); });
// A font that finishes loading redraws the thumbnails and the preview.
document.fonts.addEventListener('loadingdone', () => { for (const r of rows) r.show(); showBig(); });
markFonts();
// Switching by hand picks a size that suits the new kind; a setting put back after a refresh keeps its own size.
$('kind').addEventListener('change', e => { if (e.isTrusted) $('size').value = kind() === 'logo' ? 20 : 5; syncKind(); changed(); });
$('logo').addEventListener('change', async () => {
  const f = $('logo').files[0];
  logo = f ? await loadImage(f).catch(() => null) : null; logoName = f?.name || '';
  $('logoErr').hidden = !f || !!logo;
  keepForTab('logo', f ? [f] : []).catch(() => {});
  changed();
});
// The logo comes back after a refresh, like the picked images.
takeKept('logo').then(f => { if (f.length) setInputFiles($('logo'), f); }).catch(() => {});
$('text').addEventListener('input', changed);
for (const id of ['where', 'size', 'opacity', 'color', 'posx']) { $(id).addEventListener('input', changed); $(id).addEventListener('change', changed); }
// A new format changes the file sizes and whether quality matters, not the watermark.
$('format').addEventListener('change', () => { syncQualityRow(); for (const r of rows) { r.size = null; r.show(); } showBig(); sizeSoon(); });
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
  const out = $('out'), todo = rows.filter(r => has(r.t));
  out.textContent = '';
  if (!todo.length) { out.textContent = rows.length ? (kind() === 'logo' ? 'Choose a logo picture first.' : 'Type the watermark text first.') : 'Choose some images first.'; return; }
  for (const r of todo) {
    const li = document.createElement('li'); out.append(li);
    try {
      await fontReady(r.t);
      const fmt = fmtFor(r);
      const blob = await watermarkImageToBlob(r.img, fmt, readQuality($('quality')), r.t);
      resultItem(li, blob, renameExt(r.file.name, EXT[fmt]).replace(/(\.\w+)$/, '-watermarked$1'), `${said(r.t)}, ${formatBytes(blob.size)}`, { from: r.file.size });
    } catch (e) { li.textContent = e.message; }
  }
  addDownloadAll(out, 'watermarked-images.zip');
});
