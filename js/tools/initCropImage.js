// Wires the crop-image page: drag or type a rectangle on a preview, then export that area.
import { loadImage } from '../lib/loadImage.js';
import { drawCropPreview } from '../lib/drawCropPreview.js';
import { cropImageToBlob } from '../lib/cropImageToBlob.js';
import { outputType } from '../lib/outputType.js';
import { extForType } from '../lib/extForType.js';
import { renameExt } from '../lib/renameExt.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';

const $ = id => document.getElementById(id), cv = $('preview'), F = ['x', 'y', 'w', 'h'];
let file, img, rect, start;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.round(v)));
function setRect(r) {
  const W = img.naturalWidth, H = img.naturalHeight, x = clamp(r.x, 0, W - 1), y = clamp(r.y, 0, H - 1);
  rect = { x, y, w: clamp(r.w, 1, W - x), h: clamp(r.h, 1, H - y) };
  F.forEach(k => { $(k).value = rect[k]; });
  drawCropPreview(cv, img, rect);
}
function toImg(e) {
  const b = cv.getBoundingClientRect();
  return { x: (e.clientX - b.left) * img.naturalWidth / b.width, y: (e.clientY - b.top) * img.naturalHeight / b.height };
}
function ratio() { const [a, b] = $('ratio').value.split('/'); return a ? a / b : 0; }

$('file').addEventListener('change', async () => {
  $('out').textContent = '';
  file = $('file').files[0]; if (!file) return;
  try { img = await loadImage(file); } catch (e) { $('out').textContent = e.message; return; }
  const s = Math.min(1, 720 / img.naturalWidth);
  cv.width = Math.round(img.naturalWidth * s); cv.height = Math.round(img.naturalHeight * s);
  setRect({ x: 0, y: 0, w: img.naturalWidth, h: img.naturalHeight });
});
F.forEach(k => $(k).addEventListener('input', () => img && setRect({ ...rect, [k]: +$(k).value })));
$('ratio').addEventListener('change', () => { const r = ratio(); if (img && r) setRect({ ...rect, h: rect.w / r }); });

cv.addEventListener('pointerdown', e => { if (!img) return; start = toImg(e); cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', e => {
  if (!start) return;
  const p = toImg(e), r = ratio();
  let w = p.x - start.x, h = p.y - start.y;
  if (r) h = (h < 0 ? -1 : 1) * Math.abs(w) / r;
  setRect({ x: Math.min(start.x, start.x + w), y: Math.min(start.y, start.y + h), w: Math.abs(w), h: Math.abs(h) });
});
cv.addEventListener('pointerup', () => { start = null; });

$('go').addEventListener('click', async () => {
  if (!img) return;
  const li = document.createElement('li'), type = outputType(file, '');
  $('out').textContent = ''; $('out').append(li);
  try {
    const blob = await cropImageToBlob(img, type, 0.92, rect);
    resultItem(li, blob, renameExt(file.name, extForType(type)), `${rect.w}x${rect.h}, ${formatBytes(blob.size)}`);
  } catch (e) { li.textContent = e.message; }
});
