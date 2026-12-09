// Wires the convert-image page: read each file, re-encode, list download links.
import { loadImage } from '../lib/loadImage.js';
import { imageToBlob } from '../lib/imageToBlob.js';
import { renameExt } from '../lib/renameExt.js';
import { formatBytes } from '../lib/formatBytes.js';
import { downloadLink } from '../lib/downloadLink.js';

const EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
const $ = id => document.getElementById(id);

$('go').addEventListener('click', async () => {
  const type = $('format').value, q = Math.min(100, Math.max(1, +$('quality').value || 90)) / 100;
  const out = $('out'); out.textContent = '';
  for (const file of $('files').files) {
    const li = document.createElement('li'); out.append(li);
    try {
      const blob = await imageToBlob(await loadImage(file), type, q);
      li.append(downloadLink(blob, renameExt(file.name, EXT[type])), ` ${formatBytes(file.size)} to ${formatBytes(blob.size)}`);
    } catch (e) { li.textContent = e.message; }
  }
});
