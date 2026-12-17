// Wires No crop: fit each whole photo into a square, 4:5, story, or wide frame on a blurred or colored background, preview each one, see the file size live, and save them all.
import { drawNoCrop } from '../lib/drawNoCrop.js';
import { loadImage } from '../lib/loadImage.js';
import { newCanvas } from '../lib/newCanvas.js';
import { canvasToBlob } from '../lib/canvasToBlob.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';
import { liveSize } from '../lib/liveSize.js';
import { track } from '../lib/track.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
let files = [], shown = 0, run = 0;

function settings(img) {
  const bg = $('bg').value, iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  return {
    ratio: $('shape').value.split(':').map(Number),
    long: +$('long').value || Math.max(iw, ih),
    background: bg === 'white' || bg === 'black' || bg === 'own' ? 'color' : bg,
    color: bg === 'white' ? '#ffffff' : bg === 'black' ? '#000000' : $('color').value,
    space: +$('space').value / 100,
  };
}
// See-through needs a format that keeps it; JPG would turn it white.
const format = () => $('bg').value === 'clear' && $('format').value === 'image/jpeg' ? 'image/png' : $('format').value;
const make = async file => { const img = await loadImage(file); return canvasToBlob(drawNoCrop(newCanvas(1, 1), img, settings(img)), format(), 0.9); };

async function preview() {
  const me = ++run, file = files[shown];
  if (!file) return;
  try {
    const img = await loadImage(file);
    if (me !== run) return;
    const p = settings(img), c = $('preview');
    drawNoCrop(c, img, { ...p, long: Math.min(p.long, 900) });
    $('which').textContent = `Photo ${shown + 1} of ${files.length}`;
    $('info').textContent = `${img.naturalWidth} x ${img.naturalHeight}, ${formatBytes(file.size)}`;
  } catch (e) { $('info').textContent = e.message; }
}
function changed() {
  $('colorrow').hidden = $('bg').value !== 'own';
  $('spaceout').textContent = $('space').value;
  $('format').querySelector('[value="image/jpeg"]').textContent = $('bg').value === 'clear' ? 'JPG (saved as PNG to keep see-through)' : 'JPG';
  preview();
}
for (const id of ['shape', 'bg', 'color', 'space', 'long', 'format']) $(id).addEventListener('input', changed);

$('files').addEventListener('change', () => {
  files = [...$('files').files]; shown = 0; $('out').textContent = '';
  $('stagehint').hidden = !!files.length; $('view').hidden = !files.length; $('nav').hidden = files.length < 2;
  changed();
});
$('prev').addEventListener('click', () => { shown = (shown - 1 + files.length) % files.length; preview(); });
$('next').addEventListener('click', () => { shown = (shown + 1) % files.length; preview(); });

liveSize(make);

$('go').addEventListener('click', async () => {
  const out = $('out'); out.textContent = '';
  if (!files.length) { out.textContent = 'Choose a photo first.'; return; }
  const go = $('go'); go.disabled = true;
  const [rw, rh] = $('shape').value.split(':');
  for (const file of files) {
    const li = out.appendChild(el('li', { textContent: `Fitting ${file.name}...` }));
    try {
      const blob = await make(file), img = await loadImage(file), p = settings(img);
      const W = Math.round(p.ratio[0] >= p.ratio[1] ? p.long : p.long * p.ratio[0] / p.ratio[1]), H = Math.round(p.ratio[1] >= p.ratio[0] ? p.long : p.long * p.ratio[1] / p.ratio[0]);
      resultItem(li, blob, `${file.name.replace(/\.[^.]+$/, '')}-${rw}x${rh}.${EXT[format()]}`, `${W} x ${H}, ${rw}:${rh}, ${formatBytes(blob.size)}`, { from: file.size });
    } catch (e) { li.textContent = `${file.name}: ${e.message}`; }
  }
  addDownloadAll(out, 'no-crop.zip');
  go.disabled = false;
  track('no_crop', { shape: $('shape').value, background: $('bg').value, count: files.length });
});
