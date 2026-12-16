// Wires the compress-image page: re-encode at lower quality (and optional width), report the saving.
import { loadImage } from '../lib/loadImage.js';
import { fitSize } from '../lib/fitSize.js';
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
$('quality').addEventListener('input', () => { $('qv').textContent = $('quality').value; });

// Live file size of the first image, above the main button.
liveSize(async file => {
  const img = await loadImage(file), w = img.naturalWidth, h = img.naturalHeight, maxW = +$('maxW').value;
  const { width, height } = maxW && maxW < w ? fitSize(w, h, { maxW }) : { width: w, height: h };
  return imageToBlob(img, $('format').value, readQuality($('quality'), 75), width, height);
});

$('go').addEventListener('click', async () => {
  const type = $('format').value, q = readQuality($('quality'), 75), maxW = +$('maxW').value;
  const out = $('out'); out.textContent = '';
  for (const file of $('files').files) {
    const li = document.createElement('li'); out.append(li);
    try {
      const img = await loadImage(file), w = img.naturalWidth, h = img.naturalHeight;
      const { width, height } = maxW && maxW < w ? fitSize(w, h, { maxW }) : { width: w, height: h };
      const blob = await imageToBlob(img, type, q, width, height);
      const pct = Math.round((1 - blob.size / file.size) * 100);
      resultItem(li, blob, renameExt(file.name, extForType(type)), `${formatBytes(file.size)} to ${formatBytes(blob.size)}` + (pct > 0 ? '' : ', keep the original'), { from: file.size });
    } catch (e) { li.textContent = e.message; }
  }
  addDownloadAll(out, 'compressed-images.zip');
});
