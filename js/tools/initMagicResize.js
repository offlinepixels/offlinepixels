// Wires the Magic resize page: one picture and a headline become every social media size at once. Each size shows live with its file size; drag one to move its crop, tap the photo to set the subject for all of them.
import { loadImage } from '../lib/loadImage.js';
import { guessFocus } from '../lib/guessFocus.js';
import { drawDesign } from '../lib/drawDesign.js';
import { SOCIAL_SIZES } from '../lib/socialSizes.js';
import { canvasToBlob } from '../lib/canvasToBlob.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';
import { downloadLink } from '../lib/downloadLink.js';
import { newCanvas } from '../lib/newCanvas.js';
import { addCreatorMeta } from '../lib/addCreatorMeta.js';
import { creatorFields } from '../lib/creatorFields.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const busy = text => [el('span', { className: 'spin', ariaHidden: 'true' }), text];
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const PREVIEW = 440; // longest side of each preview, in pixels
const sizes = SOCIAL_SIZES.map(s => ({ ...s }));
let img = null, base = 'design', focus = { x: 0.5, y: 0.45 }, guessed = true, nudges = {}, cards = new Map(), made = new Map(), timer, run = 0;

const opts = () => ({
  headline: $('headline').value, sub: $('sub').value, place: $('place').value, look: $('look').value, font: $('font').value,
  size: +$('tsize').value / 100, textColor: $('tcolor').value, stroke: +$('stroke').value, strokeColor: $('strokecolor').value, bandColor: $('bcolor').value,
  fit: $('fit').value, bg: $('bg').value, bgColor: $('bgcolor').value, zoom: +$('zoom').value / 100,
});
const type = () => $('format').value;
const ext = () => (type() === 'image/png' ? 'png' : 'jpg');
const focusFor = s => nudges[s.id] || focus;
// Text dragged by hand, per size, as shares of the frame.
let texts = {};
const optsFor = (s, o = opts()) => ({ ...o, tx: texts[s.id]?.x || 0, ty: texts[s.id]?.y || 0 });
const picked = () => sizes.filter(s => s.on);
const nameFor = s => `${base}-${s.id}-${s.w}x${s.h}.${ext()}`;
const keyFor = (s, o) => JSON.stringify([optsFor(s, o), s.w, s.h, focusFor(s), type(), creator()]);

// The size ticks, built from the shared list; a custom size can be added.
function sizeTicks() {
  $('sizes').replaceChildren(...sizes.map(s => {
    const box = el('input', { type: 'checkbox', checked: s.on });
    box.addEventListener('change', () => { s.on = box.checked; drawAll(); });
    return el('label', { className: 'sizetick' }, box, el('span', {}, el('b', { textContent: s.name }), el('small', { textContent: `${s.w} x ${s.h}` })));
  }));
}
$('addsize').addEventListener('click', () => {
  const w = Math.round(+$('cw').value), h = Math.round(+$('ch').value);
  if (!(w >= 16 && h >= 16 && w <= 8000 && h <= 8000)) { $('cw').focus(); return; }
  const id = `custom-${w}x${h}`;
  if (!sizes.some(s => s.id === id)) sizes.push({ id, name: 'Your size', w, h, on: true });
  sizeTicks(); drawAll();
});

// The photo with a dot on its subject: tap to move the dot, which every size follows.
function showFocus() {
  const c = $('focuscanvas'), k = Math.min(1, 560 / Math.max(img.naturalWidth, img.naturalHeight));
  const small = newCanvas(img.naturalWidth * k, img.naturalHeight * k, img);
  c.width = small.width; c.height = small.height; c.getContext('2d').drawImage(small, 0, 0);
  $('focusdot').style.left = `${focus.x * 100}%`; $('focusdot').style.top = `${focus.y * 100}%`;
  $('focusnote').textContent = guessed ? 'Guessed from the photo. Tap where the subject is if it is wrong.' : 'Every size keeps this spot in frame.';
}
$('focuscanvas').addEventListener('click', e => {
  const r = e.currentTarget.getBoundingClientRect();
  focus = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; guessed = false; nudges = {};
  showFocus(); drawAll();
});
$('guess').addEventListener('click', () => { if (!img) return; focus = guessFocus(img); guessed = true; nudges = {}; showFocus(); drawAll(); });

// One card per size: a live preview that can be dragged to move that size's crop, its size and weight, and its own download.
function card(s) {
  const canvas = el('canvas', { tabIndex: 0 }), weight = el('span', { className: 'mrweight' }), undo = el('button', { type: 'button', className: 'mrundo', textContent: 'Undo move', hidden: true });
  const link = el('span', { className: 'mrdl' });
  const li = el('li', {}, el('div', { className: 'mrpic' }, canvas), el('p', {}, el('b', { textContent: s.name }), el('span', { textContent: `${s.w} x ${s.h}` }), weight), el('div', { className: 'mrrow' }, link, undo));
  canvas.setAttribute('aria-label', `${s.name}. Drag the text to move it, or drag elsewhere to move the photo. Arrow keys move the photo; with Shift they move the text.`);
  undo.addEventListener('click', () => { delete nudges[s.id]; delete texts[s.id]; drawOne(s); soon(); });
  // Moving the picture inside the frame: work out how far one screen pixel moves across the photo at this size.
  const move = (dx, dy) => {
    if (opts().fit === 'whole') return;
    const o = opts(), iw = img.naturalWidth, ih = img.naturalHeight, sc = Math.max(s.w / iw, s.h / ih) * o.zoom, p = canvas.clientWidth / s.w;
    const hx = s.w / sc / iw / 2, hy = s.h / sc / ih / 2, f = focusFor(s);
    nudges[s.id] = { x: Math.min(1 - hx, Math.max(hx, Math.min(1 - hx, Math.max(hx, f.x)) - dx / p / sc / iw)), y: Math.min(1 - hy, Math.max(hy, Math.min(1 - hy, Math.max(hy, f.y)) - dy / p / sc / ih)) };
    drawOne(s); soon();
  };
  // Moving the text, by a share of the frame; it may go anywhere but stays at least partly inside.
  const moveText = (dx, dy) => {
    const t = texts[s.id] || { x: 0, y: 0 };
    texts[s.id] = { x: Math.max(-0.5, Math.min(0.5, t.x + dx)), y: Math.max(-0.5, Math.min(0.5, t.y + dy)) };
    drawOne(s); soon();
  };
  const local = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  const onText = (x, y) => { const b = cards.get(s.id)?.box; return b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h; };
  // A drag that starts on the text moves the text; anywhere else it moves the photo.
  let last = null, what = null;
  canvas.addEventListener('pointerdown', e => { last = [e.clientX, e.clientY]; what = onText(...local(e)) ? 'text' : 'photo'; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (!last) { const [x, y] = local(e); canvas.style.cursor = onText(x, y) ? 'move' : opts().fit === 'whole' ? 'default' : ''; return; }
    const dx = e.clientX - last[0], dy = e.clientY - last[1];
    if (what === 'text') moveText(dx / canvas.clientWidth, dy / canvas.clientHeight); else move(dx, dy);
    last = [e.clientX, e.clientY];
  });
  for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, () => { last = null; });
  canvas.addEventListener('keydown', e => {
    const d = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[e.key];
    if (!d) return;
    e.preventDefault();
    if (e.shiftKey) moveText(d[0] / 400, d[1] / 400); else move(-d[0], -d[1]);
  });
  return { li, canvas, weight, undo, link };
}
function drawOne(s) {
  const c = cards.get(s.id); if (!c || !img) return;
  const p = drawDesign(img, s, optsFor(s), focusFor(s), PREVIEW / Math.max(s.w, s.h));
  c.box = p.textBox;
  c.canvas.width = p.width; c.canvas.height = p.height; c.canvas.getContext('2d').drawImage(p, 0, 0);
  const whole = opts().fit === 'whole';
  c.undo.hidden = !((!whole && nudges[s.id]) || texts[s.id]);
  $('undoall').hidden = !((!whole && Object.keys(nudges).length) || Object.keys(texts).length);
  c.canvas.classList.toggle('still', opts().fit === 'whole');
}
function drawAll() {
  if (!img) return;
  const on = picked();
  for (const s of on) if (!cards.has(s.id)) cards.set(s.id, card(s));
  $('mrgrid').replaceChildren(...on.map(s => cards.get(s.id).li));
  for (const s of on) drawOne(s);
  $('fithelp').textContent = opts().fit === 'whole' ? 'The whole photo shows in every size, over a blurred copy or a color. Drag the text to move it in that size.' : 'Drag the text to move it, or drag the picture to move the crop, for that size only. Tap the photo on the left to move the subject for all sizes.';
  soon();
}
$('undoall').addEventListener('click', () => { nudges = {}; texts = {}; drawAll(); });

// Each size is made at full size in the background after every change, so its real file size shows and the downloads are ready.
function soon() { clearTimeout(timer); run++; summary(); timer = setTimeout(makeAll, 450); }
async function make(s, o) {
  const k = keyFor(s, o), hit = made.get(s.id);
  if (hit && hit.key === k) return hit.blob;
  const blob = await addCreatorMeta(await canvasToBlob(drawDesign(img, s, optsFor(s, o), focusFor(s)), type(), 0.9), creator());
  made.set(s.id, { key: k, blob });
  return blob;
}
async function makeAll() {
  const mine = run, o = opts();
  for (const s of picked()) {
    if (mine !== run) return;
    try { await make(s, o); } catch (e) { cards.get(s.id).weight.textContent = e.message; continue; }
    if (mine !== run) return;
    await new Promise(r => setTimeout(r)); // let the page answer between sizes
  }
  summary();
}
function summary() {
  const on = picked(), o = opts();
  if (!img) return;
  let total = 0, ready = 0;
  for (const s of on) {
    const hit = made.get(s.id), c = cards.get(s.id), now = hit && hit.key === keyFor(s, o);
    if (now) { total += hit.blob.size; ready++; }
    c.weight.replaceChildren(...(now ? [formatBytes(hit.blob.size)] : busy('working out')));
    const url = c.link.querySelector('a')?.href;
    if (url) URL.revokeObjectURL(url);
    c.link.replaceChildren(...(now ? [Object.assign(downloadLink(hit.blob, nameFor(s)), { textContent: 'Download', className: 'mrsave' })] : []));
  }
  $('go').disabled = !on.length;
  $('mrsum').replaceChildren(on.length
    ? el('strong', { textContent: ready === on.length ? `${plural(on.length, 'size')}, ${formatBytes(total)} in all.` : `${plural(on.length, 'size')}, making ${ready + 1} of ${on.length}...` })
    : 'Tick at least one size.');
}

for (const id of ['headline', 'sub', 'place', 'look', 'font', 'tsize', 'tcolor', 'bcolor', 'stroke', 'strokecolor', 'fit', 'bg', 'bgcolor', 'zoom', 'format']) $(id).addEventListener('input', () => { $('bgrow').hidden = $('fit').value !== 'whole'; $('bgcolor').closest('label').hidden = $('bg').value !== 'color'; drawAll(); });

$('files').addEventListener('change', async () => {
  const file = $('files').files[0];
  $('out').textContent = ''; made.clear(); cards.clear(); nudges = {}; texts = {};
  if (!file) return;
  try { img = await loadImage(file); } catch (e) { img = null; $('info').textContent = e.message; return; }
  base = file.name.replace(/\.[^.]+$/, '').replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'design';
  $('info').textContent = `${img.naturalWidth} x ${img.naturalHeight}, ${formatBytes(file.size)}`;
  focus = guessFocus(img); guessed = true;
  $('stagehint').hidden = true; $('mrview').hidden = false; $('focusview').hidden = false;
  showFocus(); drawAll();
});

// Make all sizes: reuse what the background already made, then list every file with a ZIP button.
$('go').addEventListener('click', async () => {
  const out = $('out'); out.textContent = '';
  if (!img) { out.textContent = 'Choose a picture first.'; return; }
  const on = picked(), o = opts(), go = $('go'), label = go.innerHTML;
  if (!on.length) { out.textContent = 'Tick at least one size.'; return; }
  clearTimeout(timer); run++;
  go.disabled = true; go.setAttribute('aria-busy', 'true');
  for (const [i, s] of on.entries()) {
    go.replaceChildren(...busy(`Making ${i + 1} of ${on.length}...`));
    const li = el('li'); out.append(li);
    try { const blob = await make(s, o); resultItem(li, blob, nameFor(s), `${s.name}, ${s.w} x ${s.h}, ${formatBytes(blob.size)}${creator().artist ? `, signed ${creator().artist}` : ''}`); }
    catch (e) { li.textContent = `${s.name}: ${e.message}`; }
  }
  go.innerHTML = label; go.removeAttribute('aria-busy'); go.disabled = false;
  summary();
  addDownloadAll(out, `${base}-all-sizes.zip`);
  out.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
});

const creator = creatorFields(() => soon());
sizeTicks();
