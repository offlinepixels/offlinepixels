// Wires the change-dpi page: write the chosen DPI into each PNG or JPG header and show the print size it gives.
import { loadImage } from '../lib/loadImage.js';
import { imageToBlob } from '../lib/imageToBlob.js';
import { isHeic } from '../lib/isHeic.js';
import { setPngDpi } from '../lib/setPngDpi.js';
import { setJpegDpi } from '../lib/setJpegDpi.js';
import { renameExt } from '../lib/renameExt.js';
import { previewPicks } from '../lib/previewPicks.js';
import { resultItem } from '../lib/resultItem.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';

const $ = id => document.getElementById(id);
previewPicks($('files'));
$('preset').addEventListener('change', () => { if ($('preset').value) $('dpi').value = $('preset').value; });
$('dpi').addEventListener('input', () => { $('preset').value = ''; });

$('go').addEventListener('click', async () => {
  const dpi = Math.min(9999, Math.max(1, Math.round(+$('dpi').value) || 300));
  const out = $('out'); out.textContent = '';
  for (const file of $('files').files) {
    const li = document.createElement('li'); out.append(li);
    try {
      const img = await loadImage(file);
      let bytes = new Uint8Array(await file.arrayBuffer());
      const isPng = bytes[0] === 0x89 && bytes[1] === 0x50, isJpg = bytes[0] === 0xff && bytes[1] === 0xd8;
      // PNG and JPG keep their exact pixels. Other formats cannot store DPI the same way, so they are saved as JPG (photos) or PNG first.
      const asJpg = isJpg || (!isPng && (isHeic(file) || file.type === 'image/jpeg'));
      if (!isPng && !isJpg) bytes = new Uint8Array(await (await imageToBlob(img, asJpg ? 'image/jpeg' : 'image/png', 0.95)).arrayBuffer());
      const blob = asJpg ? setJpegDpi(bytes, dpi) : setPngDpi(bytes, dpi);
      const w = img.naturalWidth, h = img.naturalHeight, inch = n => (n / dpi).toFixed(2), cm = n => (n / dpi * 2.54).toFixed(1);
      resultItem(li, blob, renameExt(file.name, asJpg ? 'jpg' : 'png'), `${dpi} DPI, ${w}x${h} pixels, prints at ${inch(w)} x ${inch(h)} in (${cm(w)} x ${cm(h)} cm)`, { from: file.size });
    } catch (e) { li.textContent = e.message; }
  }
  addDownloadAll(out, 'images-with-dpi.zip');
});
