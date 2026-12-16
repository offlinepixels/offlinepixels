// Wires the round-corners page: cut each image to rounded corners or a circle and list PNG download links.
import { loadImage } from '../lib/loadImage.js';
import { roundImageToBlob } from '../lib/roundImageToBlob.js';
import { renameExt } from '../lib/renameExt.js';
import { formatBytes } from '../lib/formatBytes.js';
import { previewPicks } from '../lib/previewPicks.js';
import { resultItem } from '../lib/resultItem.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';
import { liveSize } from '../lib/liveSize.js';

const $ = id => document.getElementById(id);
previewPicks($('files'));

// Live file size of the first image, above the main button.
liveSize(async file => roundImageToBlob(await loadImage(file), +$('radius').value));

$('go').addEventListener('click', async () => {
  const percent = +$('radius').value;
  const out = $('out'); out.textContent = '';
  for (const file of $('files').files) {
    const li = document.createElement('li'); out.append(li);
    try {
      const img = await loadImage(file);
      const blob = await roundImageToBlob(img, percent);
      resultItem(li, blob, renameExt(file.name, 'png'), `${percent >= 50 ? 'Fully round' : `Corners rounded ${percent} percent`}, PNG with transparent corners, ${formatBytes(blob.size)}`, { from: file.size });
    } catch (e) { li.textContent = e.message; }
  }
  addDownloadAll(out, 'rounded-images.zip');
});
