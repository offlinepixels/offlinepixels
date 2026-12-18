// Wires Screenshot markup: paste or pick a screenshot, drag on it to add arrows, boxes, steps, text, highlight, blur, or cover, then copy it or save it.
import { drawMarkup } from '../lib/drawMarkup.js';
import { loadImage } from '../lib/loadImage.js';
import { canvasToBlob } from '../lib/canvasToBlob.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';
import { setInputFiles } from '../lib/setInputFiles.js';
import { track } from '../lib/track.js';

const $ = id => document.getElementById(id);
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const canvas = $('canvas'), input = $('files');
let img = null, name = 'screenshot', marks = [], undone = [], draft = null, lastText = null;
let tool = 'arrow', color = '#e5322d';

// Line width in the picture's own pixels, so marks look the same size on a small or a 4K screenshot.
const lineSize = () => Math.max(2, Math.round(Math.max(canvas.width, canvas.height) / 320)) * +$('size').value;
const render = () => { if (img) drawMarkup(canvas, img, draft ? [...marks, draft] : marks); };
function changed() {
  $('undo').disabled = !marks.length; $('redo').disabled = !undone.length; $('clear').disabled = !marks.length;
  render();
}
function add(m) { marks.push(m); undone = []; changed(); }

async function open(file) {
  try {
    img = await loadImage(file);
  } catch (e) { $('info').textContent = e.message; return; }
  name = file.name.replace(/\.[^.]+$/, '') || 'screenshot';
  marks = []; undone = []; draft = null; lastText = null; $('out').textContent = '';
  $('info').textContent = `${img.naturalWidth} x ${img.naturalHeight}, ${formatBytes(file.size)}`;
  $('stagehint').hidden = true; $('view').hidden = false; $('marksbar').hidden = false;
  changed();
}
input.addEventListener('change', () => { if (input.files[0]) open(input.files[0]); });

// Paste a screenshot anywhere on the page; it goes through the file input so a reload keeps it like a picked file.
document.addEventListener('paste', e => {
  const item = [...(e.clipboardData?.items || [])].find(i => i.type.startsWith('image/'));
  if (!item) return;
  e.preventDefault();
  const blob = item.getAsFile(), ext = EXT[blob.type] || 'png';
  setInputFiles(input, [new File([blob], `screenshot.${ext}`, { type: blob.type })]);
});
const stage = document.querySelector('.stage');
stage.addEventListener('dragover', e => e.preventDefault());
stage.addEventListener('drop', e => { const f = [...e.dataTransfer.files].find(x => x.type.startsWith('image/') || /\.hei[cf]$/i.test(x.name)); if (f) { e.preventDefault(); setInputFiles(input, [f]); } });

// Pick a mark and a color.
for (const b of document.querySelectorAll('[data-tool]')) b.addEventListener('click', () => {
  tool = b.dataset.tool;
  document.querySelectorAll('[data-tool]').forEach(x => x.setAttribute('aria-pressed', x === b));
  $('textrow').hidden = tool !== 'text';
  canvas.style.cursor = tool === 'step' || tool === 'text' ? 'copy' : 'crosshair';
});
for (const b of document.querySelectorAll('[data-color]')) b.addEventListener('click', () => {
  color = b.dataset.color;
  document.querySelectorAll('[data-color]').forEach(x => x.setAttribute('aria-pressed', x === b));
});
$('size').addEventListener('input', render);
$('text').addEventListener('input', () => { if (lastText && marks.includes(lastText)) { lastText.text = $('text').value; render(); } });

// Drawing: a click places steps and text; a drag draws the other marks.
const point = e => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * canvas.width, y: (e.clientY - r.top) / r.height * canvas.height }; };
canvas.addEventListener('pointerdown', e => {
  if (!img || e.button > 0) return;
  const p = point(e), size = lineSize();
  if (tool === 'step') { add({ kind: 'step', x1: p.x, y1: p.y, x2: p.x, y2: p.y, color, size, n: marks.filter(m => m.kind === 'step').length + 1 }); return; }
  if (tool === 'text') {
    const text = $('text').value.trim();
    if (!text) { $('text').focus(); return; }
    lastText = { kind: 'text', x1: p.x, y1: p.y, x2: p.x, y2: p.y, color, size, text };
    add(lastText); return;
  }
  canvas.setPointerCapture(e.pointerId);
  draft = { kind: tool, x1: p.x, y1: p.y, x2: p.x, y2: p.y, color, size };
});
canvas.addEventListener('pointermove', e => { if (!draft) return; const p = point(e); draft.x2 = p.x; draft.y2 = p.y; render(); });
for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, () => {
  if (!draft) return;
  const m = draft; draft = null;
  // A plain click without a drag would leave an invisible mark, so it is dropped.
  if (Math.hypot(m.x2 - m.x1, m.y2 - m.y1) > lineSize()) add(m); else render();
});

function undo() { if (marks.length) { undone.push(marks.pop()); changed(); } }
function redo() { if (undone.length) { marks.push(undone.pop()); changed(); } }
$('undo').addEventListener('click', undo);
$('redo').addEventListener('click', redo);
$('clear').addEventListener('click', () => { if (!marks.length) return; undone = [...marks].reverse(); marks = []; changed(); });
document.addEventListener('keydown', e => {
  if (!img || !(e.ctrlKey || e.metaKey) || e.target.closest('input, textarea, select')) return;
  const k = e.key.toLowerCase();
  if (k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
  else if ((k === 'z' && e.shiftKey) || k === 'y') { e.preventDefault(); redo(); }
});

function note(text) { $('note').textContent = text; $('note').hidden = !text; }
// The saved file is drawn fresh from the marks, so a half drawn mark never ends up in it.
const finished = type => canvasToBlob(drawMarkup(document.createElement('canvas'), img, marks), type, 0.92);

$('copy').addEventListener('click', async () => {
  if (!img) { note('Choose or paste a screenshot first.'); return; }
  try {
    if (!window.ClipboardItem || !navigator.clipboard?.write) throw new Error('no clipboard');
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': finished('image/png') })]);
    note('Copied. Paste it into a chat, email, or document with Ctrl+V or Cmd+V.');
    track('screenshot_markup', { action: 'copy', marks: marks.length });
  } catch { note('This browser would not copy the picture. Press Save and attach the file instead.'); }
});

$('go').addEventListener('click', async () => {
  const out = $('out'); out.textContent = '';
  if (!img) { out.textContent = 'Choose or paste a screenshot first.'; return; }
  const type = $('format').value, li = out.appendChild(document.createElement('li'));
  li.textContent = 'Saving...';
  try {
    const blob = await finished(type);
    resultItem(li, blob, `${name}-marked.${EXT[type]}`, `${canvas.width} x ${canvas.height}, ${marks.length} ${marks.length === 1 ? 'mark' : 'marks'}, ${formatBytes(blob.size)}`);
    track('screenshot_markup', { action: 'save', marks: marks.length });
  } catch (e) { li.textContent = e.message; }
});
