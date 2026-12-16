// Wires the svg-to-png page: size each SVG, draw it with canvas, save PNG or JPG.
import { sizeSvg } from '../lib/sizeSvg.js';
import { loadImage } from '../lib/loadImage.js';
import { imageToBlob } from '../lib/imageToBlob.js';
import { extForType } from '../lib/extForType.js';
import { renameExt } from '../lib/renameExt.js';
import { formatBytes } from '../lib/formatBytes.js';
import { previewPicks } from '../lib/previewPicks.js';
import { resultItem } from '../lib/resultItem.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';

const $ = id => document.getElementById(id);
previewPicks($('files'));

$('go').addEventListener('click', async () => {
  const type = $('format').value, width = +$('width').value || 0;
  const out = $('out'); out.textContent = '';
  for (const file of $('files').files) {
    const li = document.createElement('li'); out.append(li);
    try {
      const svg = sizeSvg(await file.text(), width);
      const img = await loadImage(new File([svg.blob], file.name, { type: 'image/svg+xml' }));
      const blob = await imageToBlob(img, type, 0.92, svg.width, svg.height);
      resultItem(li, blob, renameExt(file.name, extForType(type)), `${svg.width}x${svg.height}, ${formatBytes(blob.size)}`, { from: file.size });
    } catch (e) { li.textContent = `${file.name}: ${e.message}`; }
  }
  addDownloadAll(out, 'svg-images.zip');
});
