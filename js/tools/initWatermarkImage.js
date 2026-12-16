// Wires the watermark-image page: stamp text on each image, keep its format, list download links.
import { loadImage } from '../lib/loadImage.js';
import { watermarkImageToBlob } from '../lib/watermarkImageToBlob.js';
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
liveSize(async file => {
  const text = $('text').value.trim();
  if (!text) return null;
  const opts = { text, where: $('where').value, opacity: +$('opacity').value / 100, sizePct: +$('size').value, color: $('color').value };
  return watermarkImageToBlob(await loadImage(file), outputType(file, ''), 0.92, opts);
});

$('go').addEventListener('click', async () => {
  const out = $('out'); out.textContent = '';
  const text = $('text').value.trim();
  if (!text) { out.textContent = 'Type the watermark text first.'; return; }
  const opts = { text, where: $('where').value, opacity: +$('opacity').value / 100, sizePct: +$('size').value, color: $('color').value };
  for (const file of $('files').files) {
    const li = document.createElement('li'); out.append(li);
    try {
      const type = outputType(file, '');
      const blob = await watermarkImageToBlob(await loadImage(file), type, 0.92, opts);
      resultItem(li, blob, renameExt(file.name, extForType(type)).replace(/(\.\w+)$/, '-watermarked$1'), `${formatBytes(blob.size)}`, { from: file.size });
    } catch (e) { li.textContent = e.message; }
  }
  addDownloadAll(out, 'watermarked-images.zip');
});
