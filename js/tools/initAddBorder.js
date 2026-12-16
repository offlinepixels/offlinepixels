// Wires the add-border page: draw each image with a colored border around it and list download links.
import { loadImage } from '../lib/loadImage.js';
import { borderImageToBlob } from '../lib/borderImageToBlob.js';
import { outputType } from '../lib/outputType.js';
import { extForType } from '../lib/extForType.js';
import { readQuality } from '../lib/readQuality.js';
import { renameExt } from '../lib/renameExt.js';
import { previewPicks } from '../lib/previewPicks.js';
import { resultItem } from '../lib/resultItem.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';
import { liveSize } from '../lib/liveSize.js';

const $ = id => document.getElementById(id);
previewPicks($('files'));

// Live file size of the first image, above the main button.
liveSize(async file => {
  const img = await loadImage(file), amount = Math.max(0, +$('size').value || 0), percent = $('unit').value === 'pct';
  const size = Math.round(percent ? Math.min(img.naturalWidth, img.naturalHeight) * amount / 100 : amount);
  return borderImageToBlob(img, outputType(file, $('format').value), readQuality($('quality')), size, $('color').value);
});

$('go').addEventListener('click', async () => {
  const amount = Math.max(0, +$('size').value || 0), percent = $('unit').value === 'pct';
  const q = readQuality($('quality'));
  const out = $('out'); out.textContent = '';
  for (const file of $('files').files) {
    const li = document.createElement('li'); out.append(li);
    try {
      const img = await loadImage(file), type = outputType(file, $('format').value);
      // A percent border is measured against the shorter side, so it looks the same on tall and wide pictures.
      const size = Math.round(percent ? Math.min(img.naturalWidth, img.naturalHeight) * amount / 100 : amount);
      const blob = await borderImageToBlob(img, type, q, size, $('color').value);
      resultItem(li, blob, renameExt(file.name, extForType(type)), `${size} pixel border, now ${img.naturalWidth + size * 2}x${img.naturalHeight + size * 2}`, { from: file.size });
    } catch (e) { li.textContent = e.message; }
  }
  addDownloadAll(out, 'bordered-images.zip');
});
