// Wires the photo-filters page: one-tap looks previewed on the first picked image, a strength slider, then the look applied to every image.
import { loadImage } from '../lib/loadImage.js';
import { newCanvas } from '../lib/newCanvas.js';
import { fitSize } from '../lib/fitSize.js';
import { photoFilters } from '../lib/photoFilters.js';
import { filterMatrix } from '../lib/filterMatrix.js';
import { applyColorMatrix } from '../lib/applyColorMatrix.js';
import { canvasToBlob } from '../lib/canvasToBlob.js';
import { outputType } from '../lib/outputType.js';
import { extForType } from '../lib/extForType.js';
import { readQuality } from '../lib/readQuality.js';
import { renameExt } from '../lib/renameExt.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';
import { previewPicks } from '../lib/previewPicks.js';
import { liveSize } from '../lib/liveSize.js';

const $ = id => document.getElementById(id);
const FILTERS = photoFilters(), view = $('view'), grid = $('looks'), strength = $('strength');
let first = null, chosen = FILTERS[1];
previewPicks($('files'));
const matrix = () => filterMatrix(chosen.steps, strength.value / 100);
const scaled = (img, box) => { const { width, height } = fitSize(img.naturalWidth, img.naturalHeight, { maxW: box, maxH: box }); return newCanvas(Math.min(width, img.naturalWidth), Math.min(height, img.naturalHeight), img); };

// One button per look; the thumbnails are redrawn from the first image when it changes.
const buttons = FILTERS.map(f => {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'look'; b.setAttribute('aria-pressed', f === chosen);
  b.append(document.createElement('canvas'), f.label);
  b.onclick = () => { chosen = f; buttons.forEach(x => x.setAttribute('aria-pressed', x === b)); preview(); };
  grid.append(b);
  return b;
});

function thumbs() {
  if (!first) return;
  const base = scaled(first, 120);
  FILTERS.forEach((f, i) => {
    const c = buttons[i].querySelector('canvas'), t = applyColorMatrix(newCanvas(base.width, base.height, base), filterMatrix(f.steps));
    c.width = t.width; c.height = t.height; c.getContext('2d').drawImage(t, 0, 0);
  });
}

// The preview is a small copy of the first image, so it keeps up with the slider even for large photos.
function preview() {
  view.hidden = !first; grid.classList.toggle('ready', !!first);
  if (!first) return;
  const small = applyColorMatrix(scaled(first, 720), matrix());
  view.width = small.width; view.height = small.height;
  view.getContext('2d').drawImage(small, 0, 0);
}

$('files').addEventListener('change', async () => {
  const file = $('files').files[0];
  first = file ? await loadImage(file).catch(() => null) : null;
  thumbs(); preview();
});
strength.addEventListener('input', () => { strength.nextElementSibling.value = strength.value; preview(); });

// Live file size of the first image, above the main button.
liveSize(async file => {
  const img = await loadImage(file);
  return canvasToBlob(applyColorMatrix(newCanvas(img.naturalWidth, img.naturalHeight, img), matrix()), outputType(file, $('format').value), readQuality($('quality')));
});

$('go').addEventListener('click', async () => {
  const q = readQuality($('quality')), out = $('out');
  out.textContent = '';
  if (!$('files').files.length) { out.textContent = 'Choose some images first.'; return; }
  for (const file of $('files').files) {
    const li = document.createElement('li'); out.append(li);
    try {
      const img = await loadImage(file), type = outputType(file, $('format').value);
      const blob = await canvasToBlob(applyColorMatrix(newCanvas(img.naturalWidth, img.naturalHeight, img), matrix()), type, q);
      const base = file.name.replace(/\.[^.]+$/, '');
      resultItem(li, blob, renameExt(`${base}-${chosen.key}.x`, extForType(type)), `${chosen.label}, ${img.naturalWidth}x${img.naturalHeight}, ${formatBytes(blob.size)}`, { from: file.size });
    } catch (e) { li.textContent = e.message; }
  }
  addDownloadAll(out, `${chosen.key}-images.zip`);
});
