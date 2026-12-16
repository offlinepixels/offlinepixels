// Wires the convert-image page and the single format pages (jpg-to-png and so on): re-encode each file, list download links.
import { loadImage } from '../lib/loadImage.js';
import { imageToBlob } from '../lib/imageToBlob.js';
import { extForType } from '../lib/extForType.js';
import { readQuality } from '../lib/readQuality.js';
import { renameExt } from '../lib/renameExt.js';
import { formatBytes } from '../lib/formatBytes.js';
import { previewPicks } from '../lib/previewPicks.js';
import { resultItem } from '../lib/resultItem.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';
import { liveSize } from '../lib/liveSize.js';

const $ = id => document.getElementById(id);
previewPicks($('files'));

// Live file size of the first image, above the main button.
liveSize(async file => imageToBlob(await loadImage(file), $('format').value, $('quality') ? readQuality($('quality')) : 0.92));

$('go').addEventListener('click', async () => {
  const type = $('format').value, q = $('quality') ? readQuality($('quality')) : 0.92;
  const out = $('out'); out.textContent = '';
  for (const file of $('files').files) {
    const li = document.createElement('li'); out.append(li);
    try {
      const blob = await imageToBlob(await loadImage(file), type, q);
      resultItem(li, blob, renameExt(file.name, extForType(type)), `${formatBytes(file.size)} to ${formatBytes(blob.size)}`, { from: file.size });
    } catch (e) { li.textContent = e.message; }
  }
  addDownloadAll(out, 'converted-images.zip');
});
