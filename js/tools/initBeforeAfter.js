// Wires the before and after maker: pick two pictures (or one, to try the layouts), lay them out side by side, stacked, or split by a line dragged on the preview, with labels; save a picture, or a GIF where the line moves across.
import { drawBeforeAfter } from '../lib/drawBeforeAfter.js';
import { gifWriter } from '../lib/gifWriter.js';
import { quantize } from '../vendor/gifenc.esm.js';
import { loadImage } from '../lib/loadImage.js';
import { newCanvas } from '../lib/newCanvas.js';
import { canvasToBlob } from '../lib/canvasToBlob.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';
import { liveSize } from '../lib/liveSize.js';
import { track } from '../lib/track.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
let before = null, after = null, beforeFile = null, afterFile = null, stand = null, stopped = false;

// With only one picture, the after side shows it with richer color, so the layouts can be tried before the real after is picked.
function standIn(img) {
  const c = newCanvas(img.naturalWidth, img.naturalHeight), g = c.getContext('2d');
  g.filter = 'saturate(1.6) contrast(1.12) brightness(1.04)'; g.drawImage(img, 0, 0);
  return c;
}
const pair = () => before && [before, after || stand];
const opts = (width = +$('width').value) => ({
  layout: $('layout').value === 'wipe' ? 'split' : $('layout').value, at: +$('at').value / 100, width,
  gap: $('layout').value === 'side' || $('layout').value === 'stack' ? Math.round(+$('gap').value * width / 1600) : 0, background: $('gapcolor').value,
  labels: $('labels').checked, beforeText: $('beforetext').value.trim(), afterText: $('aftertext').value.trim(), labelAt: $('labelat').value,
});

function draw() {
  const p = pair();
  $('stagehint').hidden = !!p; $('view').hidden = !p;
  const layout = $('layout').value, wipe = layout === 'wipe';
  $('atrow').hidden = layout !== 'split'; $('gaprow').hidden = !(layout === 'side' || layout === 'stack');
  $('gifrow').hidden = !wipe; $('formatrow').hidden = wipe; $('width').closest('label').hidden = wipe;
  $('go').textContent = wipe ? 'Make the GIF' : 'Save';
  if (!p) return;
  drawBeforeAfter($('preview'), ...p, opts(1200));
  $('note').textContent = !after ? 'Add the after picture. Until then the after side shows this photo with richer color, so you can try the layouts.'
    : layout === 'split' ? 'Drag on the picture to move the line.' : wipe ? 'Drag on the picture to see the line move; the GIF slides it across and back.' : '';
}
for (const id of ['layout', 'at', 'labels', 'beforetext', 'aftertext', 'labelat', 'width', 'gap', 'gapcolor', 'format', 'gifwidth', 'speed']) $(id).addEventListener('input', draw);

// Dragging on the preview moves the split line.
const canvas = $('preview');
const moveLine = e => {
  if (!['split', 'wipe'].includes($('layout').value)) return;
  const r = canvas.getBoundingClientRect();
  $('at').value = Math.round(Math.min(95, Math.max(5, (e.clientX - r.left) / r.width * 100)));
  draw();
};
canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); moveLine(e); });
canvas.addEventListener('pointermove', e => { if (canvas.hasPointerCapture(e.pointerId)) moveLine(e); });

async function pick(file, which) {
  const info = $(which === 'after' ? 'info2' : 'info');
  if (!file) return;
  try {
    const img = await loadImage(file);
    info.textContent = `${img.naturalWidth} x ${img.naturalHeight}, ${formatBytes(file.size)}`;
    if (which === 'after') { after = img; afterFile = file; } else { before = img; beforeFile = file; stand = standIn(img); }
  } catch (e) { info.textContent = e.message; }
}
$('files').addEventListener('change', async () => {
  const [a, b] = $('files').files; $('out').textContent = '';
  await pick(a, 'before');
  if (b) await pick(b, 'after');
  draw();
});
$('after').addEventListener('change', async () => { await pick($('after').files[0], 'after'); draw(); });
$('swap').addEventListener('click', () => {
  if (!before || !after) return;
  [before, after] = [after, before]; [beforeFile, afterFile] = [afterFile, beforeFile]; stand = standIn(before);
  [$('info').textContent, $('info2').textContent] = [$('info2').textContent, $('info').textContent];
  draw();
});

const still = () => canvasToBlob(drawBeforeAfter(newCanvas(1, 1), ...pair(), opts()), $('format').value, 0.9);
// The size line shows the picture's size; a GIF's size shows once it is made.
liveSize(async () => pair() && $('layout').value !== 'wipe' ? still() : null);

// The moving line: one palette from both pictures, the line easing across and back, holding at each end.
async function makeGif(progress) {
  const width = +$('gifwidth').value, speed = +$('speed').value, fps = 20;
  const frame = at => { const c = drawBeforeAfter(newCanvas(1, 1), ...pair(), { ...opts(width), at }); return c.getContext('2d').getImageData(0, 0, c.width, c.height); };
  const a = frame(0.02), b = frame(0.98), mix = new Uint8ClampedArray(a.data.length + b.data.length);
  mix.set(a.data); mix.set(b.data, a.data.length);
  // keep 0: only pixels that land on the very same color are skipped, so even a subtle edit shows as the line passes.
  const gif = gifWriter({ palette: quantize(mix, 255), width: a.width, height: a.height, keep: 0 });
  const glide = Math.round(speed * fps), hold = Math.round(0.7 * fps), ease = t => t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
  const stops = [...Array(hold).fill(0.02), ...Array.from({ length: glide }, (_, i) => 0.02 + 0.96 * ease(i / glide)), ...Array(hold).fill(0.98), ...Array.from({ length: glide }, (_, i) => 0.98 - 0.96 * ease(i / glide))];
  for (let i = 0; i < stops.length; i++) {
    if (stopped) throw new Error('stopped');
    gif.add(frame(stops[i]).data, i * 1000 / fps);
    progress((i + 1) / stops.length, gif.size);
    if (i % 4 === 3) await new Promise(r => setTimeout(r));
  }
  return { blob: gif.finish(stops.length * 1000 / fps), width: a.width, height: a.height, seconds: stops.length / fps };
}

$('go').addEventListener('click', async () => {
  const out = $('out'); out.textContent = '';
  if (!before) { out.textContent = 'Choose the before picture first.'; return; }
  if (!after) { out.textContent = 'Choose the after picture too. The preview only borrows the before picture to show the layout.'; return; }
  const name = `${beforeFile.name.replace(/\.[^.]+$/, '')}-before-after`, go = $('go');
  go.disabled = true; stopped = false;
  try {
    if ($('layout').value === 'wipe') {
      $('progress').hidden = false; const label = $('progress').querySelector('span');
      const r = await makeGif((share, size) => { $('bar').value = share; label.textContent = `${Math.round(share * 100)}%, ${formatBytes(size)} so far`; });
      resultItem(out.appendChild(el('li')), r.blob, `${name}.gif`, `GIF, ${r.width} x ${r.height}, ${r.seconds.toFixed(1)} s loop, ${formatBytes(r.blob.size)}`);
    } else {
      const blob = await still(), c = drawBeforeAfter(newCanvas(1, 1), ...pair(), opts());
      resultItem(out.appendChild(el('li')), blob, `${name}.${EXT[$('format').value]}`, `${c.width} x ${c.height}, ${formatBytes(blob.size)}`);
    }
    track('before_after', { layout: $('layout').value });
  } catch (e) { out.textContent = /stopped/.test(e.message) ? 'Stopped.' : e.message; }
  go.disabled = false; $('progress').hidden = true;
});
$('stop').addEventListener('click', () => { stopped = true; });
draw();
