// Wires the heic-to-jpg page: decode each iPhone HEIC photo and offer it as JPG or PNG. When a file holds several images, they show as thumbnails to pick from.
import { heicToBlob } from '../lib/heicToBlob.js';
import { isHeic } from '../lib/isHeic.js';
import { loadImage } from '../lib/loadImage.js';
import { imageToBlob } from '../lib/imageToBlob.js';
import { canvasToBlob } from '../lib/canvasToBlob.js';
import { readHeicImage } from '../lib/readHeicImage.js';
import { newCanvas } from '../lib/newCanvas.js';
import { fitSize } from '../lib/fitSize.js';
import { extForType } from '../lib/extForType.js';
import { readQuality } from '../lib/readQuality.js';
import { renameExt } from '../lib/renameExt.js';
import { formatBytes } from '../lib/formatBytes.js';
import { previewPicks } from '../lib/previewPicks.js';
import { resultItem } from '../lib/resultItem.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';
import { liveSize } from '../lib/liveSize.js';

const $ = id => document.getElementById(id);
const picked = new Map(); // file -> Set of chosen image numbers, only for files with more than one image
let scan = 0;
previewPicks($('files'));

// Looks inside each HEIC for extra images and shows a strip of thumbnails for the ones that have them.
$('files').addEventListener('change', async () => {
  const me = ++scan, box = $('frames');
  picked.clear(); box.textContent = ''; box.hidden = true;
  for (const file of $('files').files) {
    if (!isHeic(file)) continue;
    const main = await readHeicImage(file).catch(() => null);
    if (me !== scan) return;
    if (!main || main.count < 2) continue;
    const chosen = new Set([main.primary]); picked.set(file, chosen);
    const strip = document.createElement('div'); strip.className = 'frames';
    const head = document.createElement('p');
    head.textContent = `${file.name} holds ${main.count} images. Pick the ones to save:`;
    box.append(head, strip); box.hidden = false;
    for (let i = 0; i < main.count; i++) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'frame';
      b.setAttribute('aria-pressed', chosen.has(i));
      b.append(document.createElement('canvas'), i === main.primary ? `${i + 1} (main)` : `${i + 1}`);
      b.onclick = () => { chosen.has(i) ? chosen.delete(i) : chosen.add(i); b.setAttribute('aria-pressed', chosen.has(i)); };
      strip.append(b);
    }
    for (let i = 0; i < main.count; i++) {
      const img = await readHeicImage(file, i).catch(() => null);
      if (me !== scan) return;
      if (!img) continue;
      const { width, height } = fitSize(img.canvas.width, img.canvas.height, { maxW: 160, maxH: 160 });
      const t = newCanvas(width, height, img.canvas), c = strip.children[i].querySelector('canvas');
      c.width = t.width; c.height = t.height; c.getContext('2d').drawImage(t, 0, 0);
    }
  }
});

// Live file size of the first image, above the main button.
liveSize(async file => imageToBlob(await loadImage(file), $('format').value, readQuality($('quality'), 92)));

$('go').addEventListener('click', async () => {
  const type = $('format').value, q = readQuality($('quality'), 92), out = $('out');
  out.textContent = '';
  for (const file of $('files').files) {
    const chosen = picked.get(file);
    const jobs = chosen ? [...chosen].sort((a, b) => a - b) : [null];
    if (!jobs.length) continue;
    for (const i of jobs) {
      const li = document.createElement('li'); li.textContent = `${file.name}: converting...`; out.append(li);
      try {
        const blob = i !== null ? await canvasToBlob((await readHeicImage(file, i)).canvas, type, q)
          : isHeic(file) ? await heicToBlob(file, type, q) : await imageToBlob(await loadImage(file), type, q);
        const name = renameExt(i !== null && jobs.length > 1 ? file.name.replace(/(\.[^.]+)?$/, `-${i + 1}$1`) : file.name, extForType(type));
        resultItem(li, blob, name, `${formatBytes(file.size)} to ${formatBytes(blob.size)}`, { from: jobs.length > 1 ? 0 : file.size });
      } catch (e) { li.textContent = e.message; }
    }
  }
  addDownloadAll(out, 'converted-photos.zip');
});
