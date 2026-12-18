// Wires Photo to sketch: each picked photo shows live as a pencil sketch, color pencil, cartoon, or comic ink drawing, with line and color controls, then saves one or all.
import { sketchImage } from '../lib/sketchImage.js';
import { loadImage } from '../lib/loadImage.js';
import { newCanvas } from '../lib/newCanvas.js';
import { canvasToBlob } from '../lib/canvasToBlob.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';
import { track } from '../lib/track.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const PREVIEW = 900;
let files = [], shown = 0, style = 'pencil', run = 0, original = null;

const settings = () => ({ lines: +$('lines').value / 100, levels: +$('levels').value });
const frame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r)));
// The photo at a given longest side, drawn into a canvas, then turned into the drawing in place.
function draw(img, long) {
  const iw = img.naturalWidth, ih = img.naturalHeight, k = long && Math.max(iw, ih) > long ? long / Math.max(iw, ih) : 1;
  const c = newCanvas(iw * k, ih * k, img), ctx = c.getContext('2d');
  ctx.putImageData(sketchImage(ctx.getImageData(0, 0, c.width, c.height), style, settings()), 0, 0);
  return c;
}

async function preview() {
  const me = ++run, file = files[shown];
  if (!file) return;
  try {
    const img = await loadImage(file);
    if (me !== run) return;
    original = img;
    const c = draw(img, PREVIEW), p = $('preview');
    p.width = c.width; p.height = c.height; p.getContext('2d').drawImage(c, 0, 0);
    $('hold').setAttribute('aria-pressed', 'false');
    $('which').textContent = `Photo ${shown + 1} of ${files.length}`;
    $('info').textContent = `${img.naturalWidth} x ${img.naturalHeight}, ${formatBytes(file.size)}`;
  } catch (e) { $('info').textContent = e.message; }
}
let timer;
function changed() {
  $('linesout').textContent = $('lines').value; $('levelsout').textContent = $('levels').value;
  $('levelsrow').hidden = style !== 'cartoon';
  clearTimeout(timer); timer = setTimeout(preview, 60); // sliders fire fast; draw once they settle a moment
}
for (const id of ['lines', 'levels']) $(id).addEventListener('input', changed);
for (const b of document.querySelectorAll('[data-style]')) b.addEventListener('click', () => {
  style = b.dataset.style;
  document.querySelectorAll('[data-style]').forEach(x => x.setAttribute('aria-pressed', x === b));
  changed();
});
// Switch between the drawing and the photo it came from.
$('hold').addEventListener('click', () => {
  if (!original) return;
  const on = $('hold').getAttribute('aria-pressed') !== 'true';
  $('hold').setAttribute('aria-pressed', on); $('hold').textContent = on ? 'Show the drawing' : 'Show the photo';
  if (on) { const p = $('preview'); p.getContext('2d').drawImage(original, 0, 0, p.width, p.height); } else preview();
});

$('files').addEventListener('change', () => {
  files = [...$('files').files]; shown = 0; $('out').textContent = '';
  $('stagehint').hidden = !!files.length; $('view').hidden = !files.length; $('stylebar').hidden = !files.length; $('nav').hidden = files.length < 2;
  changed();
});
$('prev').addEventListener('click', () => { shown = (shown - 1 + files.length) % files.length; preview(); });
$('next').addEventListener('click', () => { shown = (shown + 1) % files.length; preview(); });

$('go').addEventListener('click', async () => {
  const out = $('out'); out.textContent = '';
  if (!files.length) { out.textContent = 'Choose a photo first.'; return; }
  const go = $('go'); go.disabled = true;
  const type = $('format').value, long = +$('long').value;
  for (const file of files) {
    const li = out.appendChild(el('li', { textContent: `Drawing ${file.name}...` }));
    await frame(); // let the message show before the page is busy drawing
    try {
      const c = draw(await loadImage(file), long), blob = await canvasToBlob(c, type, 0.9);
      resultItem(li, blob, `${file.name.replace(/\.[^.]+$/, '')}-${style}.${EXT[type]}`, `${c.width} x ${c.height}, ${formatBytes(blob.size)}`, { from: file.size });
    } catch (e) { li.textContent = `${file.name}: ${e.message}`; }
  }
  addDownloadAll(out, 'sketches.zip');
  go.disabled = false;
  track('photo_to_sketch', { style, count: files.length });
});
