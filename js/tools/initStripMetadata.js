// Wires the strip-metadata page: redraw each image from pixels only, which drops EXIF and GPS data.
import { loadImage } from '../lib/loadImage.js';
import { imageToBlob } from '../lib/imageToBlob.js';
import { outputType } from '../lib/outputType.js';
import { readQuality } from '../lib/readQuality.js';
import { formatBytes } from '../lib/formatBytes.js';
import { previewPicks } from '../lib/previewPicks.js';
import { resultItem } from '../lib/resultItem.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';

const $ = id => document.getElementById(id);
previewPicks($('files'));

$('go').addEventListener('click', async () => {
  const q = readQuality($('quality'), 92);
  const out = $('out'); out.textContent = '';
  for (const file of $('files').files) {
    const li = document.createElement('li'); out.append(li);
    try {
      const blob = await imageToBlob(await loadImage(file), outputType(file, ''), q);
      const name = file.name.replace(/(\.[^.]+)?$/, '-clean$1');
      resultItem(li, blob, name, `${formatBytes(file.size)} to ${formatBytes(blob.size)}`, { from: file.size });
    } catch (e) { li.textContent = e.message; }
  }
  addDownloadAll(out, 'clean-images.zip');
});
