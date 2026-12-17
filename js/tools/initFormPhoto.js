// Wires the form photo and signature resizer: pick a form's rule (pixel size and KB range), frame the picture when the size is fixed, clean up a signature, and save a JPG whose file size lands inside the range.
import { loadImage } from '../lib/loadImage.js';
import { FORM_PRESETS } from '../lib/formPresets.js';
import { drawPassport } from '../lib/drawPassport.js';
import { fitJpegRange } from '../lib/fitJpegRange.js';
import { cleanSignature } from '../lib/cleanSignature.js';
import { newCanvas } from '../lib/newCanvas.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const busy = text => [el('span', { className: 'spin', ariaHidden: 'true' }), text];
const START = 1600; // longest side to start from when the size in pixels is free
let file = null, img = null, src = null, view = null, fitSpan = 1, made = null, timer, run = 0;
const dims = s => [s.naturalWidth || s.width, s.naturalHeight || s.height];
const kind = () => document.querySelector('input[name=kind]:checked').value;

function presetList() {
  const k = kind();
  $('preset').replaceChildren(...FORM_PRESETS.filter(p => p.kind === k).map(p => el('option', { value: p.id, textContent: p.name })), el('option', { value: 'custom', textContent: 'My own rule' }));
}
// The chosen rule: fixed pixel size (w, h) or none, and the KB range.
function rule() {
  if ($('preset').value !== 'custom') return FORM_PRESETS.find(p => p.id === $('preset').value);
  const n = id => Math.max(0, Math.round(+$(id).value || 0));
  const w = n('rw'), h = n('rh'), min = n('rmin'), max = n('rmax');
  return { id: 'custom', w: w && h ? Math.min(6000, w) : 0, h: w && h ? Math.min(6000, h) : 0, min, max: max && max >= min ? max : 0 };
}
const fixed = r => !!(r.w && r.h);
const range = r => r.min && r.max ? `${r.min} to ${r.max} KB` : r.max ? `under ${r.max} KB` : r.min ? `at least ${r.min} KB` : 'any file size';

// The picture the rule is applied to: the photo as it is, or the signature cleaned up.
function source() {
  src = kind() === 'sign' && $('clean').checked ? cleanSignature(img, { trim: $('trim').checked }) : img;
}
// With a fixed size the frame first covers the photo (a signature is shown whole, on white); the person can then drag and zoom.
function fresh() {
  const r = rule(), [iw, ih] = dims(src);
  if (!fixed(r)) { view = null; return; }
  fitSpan = kind() === 'sign' ? Math.max(ih, iw * r.h / r.w) * 1.04 : Math.min(ih, iw * r.h / r.w);
  view = { x: iw / 2, y: ih / 2, span: fitSpan, turn: 0 };
  $('zoom').value = 100;
}
// The picture at a scale of its starting size (only used when the size is free).
function drawAt(scale) {
  const r = rule();
  if (fixed(r)) return drawPassport(src, view, r.w, r.h);
  const [iw, ih] = dims(src), k = Math.min(1, START / Math.max(iw, ih)) * scale;
  const c = newCanvas(iw * k, ih * k); const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

function render() {
  if (!img) return;
  const r = rule(), c = $('fp');
  $('framing').hidden = !fixed(r);
  $('fphelp').textContent = fixed(r) ? `The form wants exactly ${r.w} x ${r.h} pixels. Drag the picture to move it inside the frame; zoom with the slider, the mouse wheel, or two fingers.` : 'The form does not set a size in pixels, so the whole picture is kept; it is made smaller only if the file would be too big.';
  let shown;
  if (fixed(r)) { const k = Math.max(1, 420 / Math.max(r.w, r.h)); shown = drawPassport(src, view, r.w * k, r.h * k); }
  else { const [iw, ih] = dims(src), k = Math.min(1, 900 / Math.max(iw, ih)); shown = newCanvas(iw * k, ih * k); const x = shown.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, shown.width, shown.height); x.drawImage(src, 0, 0, shown.width, shown.height); }
  c.width = shown.width; c.height = shown.height; c.getContext('2d').drawImage(shown, 0, 0);
  c.classList.toggle('still', !fixed(r));
  soon();
}

// Dragging and zooming, as on the passport photo page.
const pts = new Map();
let pinch = null;
function shift(dx, dy) { if (!view) return; const s = view.span / $('fp').clientHeight; view.x -= dx * s; view.y -= dy * s; render(); }
function zoomTo(span) { if (!view) return; view.span = Math.min(fitSpan * 3, Math.max(fitSpan / 8, span)); $('zoom').value = Math.round(fitSpan / view.span * 100); render(); }
$('fp').addEventListener('pointerdown', e => { if (!view) return; $('fp').setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), span: view.span }; } });
$('fp').addEventListener('pointermove', e => {
  const last = pts.get(e.pointerId); if (!last) return;
  pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (pts.size === 2 && pinch) { const [a, b] = [...pts.values()]; zoomTo(pinch.span * pinch.d / Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1]))); return; }
  shift(e.clientX - last[0], e.clientY - last[1]);
});
for (const t of ['pointerup', 'pointercancel']) $('fp').addEventListener(t, e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; });
$('fp').addEventListener('wheel', e => { if (!view) return; e.preventDefault(); zoomTo(view.span * Math.exp(e.deltaY * 0.0015)); }, { passive: false });
$('fp').addEventListener('keydown', e => {
  const d = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, -6], ArrowDown: [0, 6] }[e.key];
  if (d) { e.preventDefault(); shift(d[0], d[1]); }
  if (e.key === '+' || e.key === '=') zoomTo(view?.span / 1.05);
  if (e.key === '-') zoomTo(view?.span * 1.05);
});
$('zoom').addEventListener('input', () => zoomTo(fitSpan * 100 / +$('zoom').value));
$('reset').addEventListener('click', () => { if (img) { fresh(); render(); } });

function settings() {
  const sign = kind() === 'sign';
  $('signfold').hidden = !sign;
  $('customrow').hidden = $('preset').value !== 'custom';
  if (img) { source(); fresh(); render(); }
}
for (const r of document.querySelectorAll('input[name=kind]')) r.addEventListener('change', () => { presetList(); settings(); });
for (const id of ['preset', 'clean', 'trim']) $(id).addEventListener('input', settings);
for (const id of ['rw', 'rh', 'rmin', 'rmax']) $(id).addEventListener('input', settings);

// The file is made in the background after each change, so its real size shows and the download is instant.
const key = () => JSON.stringify([view, rule(), kind(), $('clean').checked, $('trim').checked]);
async function make() {
  const k = key();
  if (made && made.key === k) return made;
  const r = rule(), got = await fitJpegRange(drawAt, { min: r.min, max: r.max, free: !fixed(r) });
  made = { key: k, r, ...got };
  return made;
}
const summary = m => {
  const size = `${m.canvas.width} x ${m.canvas.height} pixels, ${formatBytes(m.blob.size)}`;
  if (!m.fits) return `${size}. Too big for ${range(m.r)} even at low quality: pick a smaller size in pixels or a larger limit.`;
  return `${size}, ${m.r.min && m.r.max ? 'inside ' : ''}${range(m.r)}${m.padded ? ' (the file was padded with blank data to reach the minimum; the picture is unchanged)' : m.quality < 0.92 ? ` (quality ${Math.round(m.quality * 100)})` : ''}.`;
};
function soon() {
  clearTimeout(timer); const mine = ++run;
  $('fpsum').replaceChildren(...busy('Working out the file size...'));
  timer = setTimeout(async () => {
    try { const m = await make(); if (mine === run) $('fpsum').textContent = summary(m); }
    catch (e) { if (mine === run) $('fpsum').textContent = e.message; }
  }, 350);
}

$('files').addEventListener('change', async () => {
  file = $('files').files[0]; $('out').textContent = ''; made = null;
  if (!file) { img = null; $('stagehint').hidden = false; $('fpview').hidden = true; return; }
  try { img = await loadImage(file); } catch (e) { img = null; $('info').textContent = e.message; return; }
  $('info').textContent = `${img.naturalWidth} x ${img.naturalHeight}, ${formatBytes(file.size)}`;
  $('stagehint').hidden = true; $('fpview').hidden = false;
  source(); fresh(); render();
});

$('go').addEventListener('click', async () => {
  const out = $('out'); out.textContent = '';
  if (!img) { out.textContent = 'Choose a photo or a signature first.'; return; }
  clearTimeout(timer); run++;
  const go = $('go'), label = go.innerHTML; go.disabled = true; go.replaceChildren(...busy('Making...'));
  try {
    const m = await make();
    resultItem(out.appendChild(el('li')), m.blob, `${kind() === 'sign' ? 'signature' : 'photo'}-${m.canvas.width}x${m.canvas.height}.jpg`, summary(m), { from: file.size });
    $('fpsum').textContent = summary(m);
  } catch (e) { out.textContent = e.message; }
  go.innerHTML = label; go.disabled = false;
});

presetList(); settings();
