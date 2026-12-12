// Wires the heic-to-jpg page: decode each iPhone HEIC photo and offer it as JPG or PNG.
import { heicToBlob } from '../lib/heicToBlob.js';
import { isHeic } from '../lib/isHeic.js';
import { loadImage } from '../lib/loadImage.js';
import { imageToBlob } from '../lib/imageToBlob.js';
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
  const type = $('format').value, q = readQuality($('quality'), 92), out = $('out');
  out.textContent = '';
  for (const file of $('files').files) {
    const li = document.createElement('li'); li.textContent = `${file.name}: converting...`; out.append(li);
    try {
      const blob = isHeic(file) ? await heicToBlob(file, type, q) : await imageToBlob(await loadImage(file), type, q);
      resultItem(li, blob, renameExt(file.name, extForType(type)), `${formatBytes(file.size)} to ${formatBytes(blob.size)}`);
    } catch (e) { li.textContent = e.message; }
  }
  addDownloadAll(out, 'converted-photos.zip');
});
