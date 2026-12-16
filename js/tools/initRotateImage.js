// Wires the rotate-image page: rotate and flip each file, list download links.
import { loadImage } from '../lib/loadImage.js';
import { rotateImageToBlob } from '../lib/rotateImageToBlob.js';
import { outputType } from '../lib/outputType.js';
import { extForType } from '../lib/extForType.js';
import { renameExt } from '../lib/renameExt.js';
import { formatBytes } from '../lib/formatBytes.js';
import { previewPicks } from '../lib/previewPicks.js';
import { resultItem } from '../lib/resultItem.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';
import { liveSize } from '../lib/liveSize.js';

const $ = id => document.getElementById(id);
previewPicks($('files'));

// Live file size of the first image, above the main button.
liveSize(async file => rotateImageToBlob(await loadImage(file), outputType(file, ''), 0.92, +$('deg').value, $('flipH').checked, $('flipV').checked));

$('go').addEventListener('click', async () => {
  const deg = +$('deg').value, flipH = $('flipH').checked, flipV = $('flipV').checked;
  const out = $('out'); out.textContent = '';
  for (const file of $('files').files) {
    const li = document.createElement('li'); out.append(li);
    try {
      const type = outputType(file, '');
      const blob = await rotateImageToBlob(await loadImage(file), type, 0.92, deg, flipH, flipV);
      resultItem(li, blob, renameExt(file.name, extForType(type)), `${formatBytes(blob.size)}`, { from: file.size });
    } catch (e) { li.textContent = e.message; }
  }
  addDownloadAll(out, 'rotated-images.zip');
});
