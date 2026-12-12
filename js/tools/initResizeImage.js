// Wires the resize-image page: read each file, scale it, list download links.
import { loadImage } from '../lib/loadImage.js';
import { fitSize } from '../lib/fitSize.js';
import { imageToBlob } from '../lib/imageToBlob.js';
import { outputType } from '../lib/outputType.js';
import { extForType } from '../lib/extForType.js';
import { readQuality } from '../lib/readQuality.js';
import { renameExt } from '../lib/renameExt.js';
import { formatBytes } from '../lib/formatBytes.js';
import { previewPicks } from '../lib/previewPicks.js';
import { resultItem } from '../lib/resultItem.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';

const $ = id => document.getElementById(id);
previewPicks($('files'));

$('go').addEventListener('click', async () => {
  const pct = document.querySelector('input[name=mode]:checked').value === 'pct';
  const opts = pct ? { percent: +$('percent').value || 100 } : { maxW: +$('maxW').value, maxH: +$('maxH').value };
  const q = readQuality($('quality'));
  const out = $('out'); out.textContent = '';
  for (const file of $('files').files) {
    const li = document.createElement('li'); out.append(li);
    try {
      const img = await loadImage(file), type = outputType(file, $('format').value);
      const { width, height } = fitSize(img.naturalWidth, img.naturalHeight, opts);
      const blob = await imageToBlob(img, type, q, width, height);
      resultItem(li, blob, renameExt(file.name, extForType(type)), `${img.naturalWidth}x${img.naturalHeight} to ${width}x${height}, ${formatBytes(file.size)} to ${formatBytes(blob.size)}`);
    } catch (e) { li.textContent = e.message; }
  }
  addDownloadAll(out, 'resized-images.zip');
});
