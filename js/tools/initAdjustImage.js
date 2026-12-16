// Wires the adjust-image page: a live preview of the first image while the sliders move, then the same settings applied to every image.
import { loadImage } from '../lib/loadImage.js';
import { newCanvas } from '../lib/newCanvas.js';
import { fitSize } from '../lib/fitSize.js';
import { adjustCanvas } from '../lib/adjustCanvas.js';
import { canvasToBlob } from '../lib/canvasToBlob.js';
import { outputType } from '../lib/outputType.js';
import { extForType } from '../lib/extForType.js';
import { readQuality } from '../lib/readQuality.js';
import { renameExt } from '../lib/renameExt.js';
import { formatBytes } from '../lib/formatBytes.js';
import { previewPicks } from '../lib/previewPicks.js';
import { resultItem } from '../lib/resultItem.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';
import { liveSize } from '../lib/liveSize.js';

const $ = id => document.getElementById(id);
const sliders = ['brightness', 'contrast', 'saturation'].map($);
const settings = () => Object.fromEntries(sliders.map(s => [s.id, +s.value]));
const view = $('view');
let first = null;
previewPicks($('files'));

// The preview is a small copy of the first image, so it keeps up with the sliders even for large photos.
function preview() {
  view.hidden = !first;
  if (!first) return;
  const { width, height } = fitSize(first.naturalWidth, first.naturalHeight, { maxW: 720, maxH: 720 });
  const small = adjustCanvas(newCanvas(Math.min(width, first.naturalWidth), Math.min(height, first.naturalHeight), first), settings());
  view.width = small.width; view.height = small.height;
  view.getContext('2d').drawImage(small, 0, 0);
}
$('files').addEventListener('change', async () => {
  const file = $('files').files[0];
  first = file ? await loadImage(file).catch(() => null) : null;
  preview();
});
for (const s of sliders) s.addEventListener('input', () => { s.nextElementSibling.value = s.value; preview(); });
$('reset').addEventListener('click', () => { for (const s of sliders) { s.value = 0; s.nextElementSibling.value = 0; } preview(); });

// Live file size of the first image, above the main button.
liveSize(async file => {
  const img = await loadImage(file);
  return canvasToBlob(adjustCanvas(newCanvas(img.naturalWidth, img.naturalHeight, img), settings()), outputType(file, $('format').value), readQuality($('quality')));
});

$('go').addEventListener('click', async () => {
  const q = readQuality($('quality'));
  const out = $('out'); out.textContent = '';
  for (const file of $('files').files) {
    const li = document.createElement('li'); out.append(li);
    try {
      const img = await loadImage(file), type = outputType(file, $('format').value);
      const blob = await canvasToBlob(adjustCanvas(newCanvas(img.naturalWidth, img.naturalHeight, img), settings()), type, q);
      resultItem(li, blob, renameExt(file.name, extForType(type)), `${img.naturalWidth}x${img.naturalHeight}, ${formatBytes(blob.size)}`, { from: file.size });
    } catch (e) { li.textContent = e.message; }
  }
  addDownloadAll(out, 'adjusted-images.zip');
});
