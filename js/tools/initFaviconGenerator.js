// Wires the favicon-generator page: render square sizes, pack an .ico, list downloads and the HTML snippet.
import { loadImage } from '../lib/loadImage.js';
import { squareCanvas } from '../lib/squareCanvas.js';
import { canvasToBlob } from '../lib/canvasToBlob.js';
import { buildIco } from '../lib/buildIco.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';
import { wireCopyButtons } from '../lib/wireCopyButtons.js';

const $ = id => document.getElementById(id);
const PNGS = [['apple-touch-icon.png', 180], ['icon-192.png', 192], ['icon-512.png', 512]];
wireCopyButtons();

$('go').addEventListener('click', async () => {
  const file = $('file').files[0], out = $('out'); out.textContent = '';
  if (!file) return;
  try {
    const img = await loadImage(file), bg = $('bg').value;
    const png = size => canvasToBlob(squareCanvas(img, size, bg), 'image/png');
    const ico = await buildIco(await Promise.all([16, 32, 48].map(async size => ({ size, blob: await png(size) }))));
    const files = [['favicon.ico', ico], ...await Promise.all(PNGS.map(async ([n, s]) => [n, await png(s)]))];
    for (const [name, blob] of files) {
      const li = document.createElement('li');
      resultItem(li, blob, name, `${formatBytes(blob.size)}`); out.append(li);
    }
    $('code').value = '<link rel="icon" href="/favicon.ico" sizes="48x48">\n<link rel="icon" href="/icon-192.png" type="image/png" sizes="192x192">\n<link rel="apple-touch-icon" href="/apple-touch-icon.png">';
    addDownloadAll(out, 'favicons.zip');
    $('snippet').hidden = false;
  } catch (e) { out.textContent = e.message; }
});
