// Wires the quote and meme maker: a quote card (theme, color, gradient, or photo behind the words), a meme (top and bottom text on a photo), or free text on a photo (any number of texts, the photo kept at its own size and format), shown live with its real file size, in one size or every social size at once.
import { loadImage } from '../lib/loadImage.js';
import { guessFocus } from '../lib/guessFocus.js';
import { drawQuoteCard } from '../lib/drawQuoteCard.js';
import { drawMemeText } from '../lib/drawMemeText.js';
import { drawTextBoxes } from '../lib/drawTextBoxes.js';
import { drawCover } from '../lib/drawCover.js';
import { SOCIAL_SIZES } from '../lib/socialSizes.js';
import { canvasToBlob } from '../lib/canvasToBlob.js';
import { newCanvas } from '../lib/newCanvas.js';
import { formatBytes } from '../lib/formatBytes.js';
import { downloadLink } from '../lib/downloadLink.js';
import { resultItem } from '../lib/resultItem.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';
import { addCreatorMeta } from '../lib/addCreatorMeta.js';
import { creatorFields } from '../lib/creatorFields.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const busy = text => [el('span', { className: 'spin', ariaHidden: 'true' }), text];
const PREVIEW = 720;
// Ready-made looks: one tap sets the background, colors, and font, which can then be changed one by one.
const THEMES = [
  { name: 'Paper', bg: 'color', c1: '#f4efe6', c2: '#e8dcc8', text: '#1d1b18', accent: '#c2410c', font: 'serif' },
  { name: 'Midnight', bg: 'color', c1: '#14161f', c2: '#2a2f45', text: '#f5f3ee', accent: '#f5c542', font: 'sans' },
  { name: 'Sunset', bg: 'gradient', c1: '#ff7a59', c2: '#7b2ff7', text: '#ffffff', accent: '#fff3b0', font: 'sans' },
  { name: 'Ocean', bg: 'gradient', c1: '#0f4c75', c2: '#3fc1c9', text: '#ffffff', accent: '#c8f7ff', font: 'serif' },
  { name: 'Mint', bg: 'color', c1: '#d8f3e5', c2: '#a7e3c6', text: '#0d3b2e', accent: '#1f8a5e', font: 'sans' },
  { name: 'Loud', bg: 'color', c1: '#ffd23f', c2: '#ffb703', text: '#1a1a1a', accent: '#e63946', font: 'poster' },
  { name: 'Rose', bg: 'gradient', c1: '#ffd1dc', c2: '#ff8fab', text: '#4a0d1f', accent: '#ffffff', font: 'script' },
  { name: 'Typewriter', bg: 'color', c1: '#000000', c2: '#222222', text: '#ffffff', accent: '#9a9a9a', font: 'type' },
];
// Where the text has been dragged to, as shares of the card: the quote, and the two meme captions.
let moved = { quote: { x: 0, y: 0 }, top: { x: 0, y: 0 }, bottom: { x: 0, y: 0 } }, boxes = {};
let mode = 'quote', img = null, photoType = '', photoName = 'photo', focus = { x: 0.5, y: 0.45 }, base = 'quote', timer, run = 0;
// Text on photo: the texts, and which one the controls change.
const newText = (n = 0) => ({ text: n ? 'More text' : 'Your text here', font: 'sans', size: 0.08, color: '#ffffff', stroke: 0.09, strokeColor: '#000000', box: false, boxColor: '#000000', align: 'center', turn: 0, x: 0.5, y: n ? Math.min(0.85, 0.5 + n * 0.12) : 0.5 });
let texts = [newText()], sel = 0;

const opts = () => ({
  quote: $('quote').value, author: $('author').value, handle: $('handle').value, bg: $('bgtype').value, c1: $('c1').value, c2: $('c2').value,
  dim: +$('dim').value / 100, font: $('font').value, align: $('align').value, text: $('tcolor').value, accent: $('accent').value,
  marks: $('marks').checked, tx: moved.quote.x, ty: moved.quote.y, stroke: +$('stroke').value, strokeColor: $('strokecolor').value, size: +$('tsize').value / 100, top: $('top').value, bottom: $('bottom').value,
});
const type = () => $('format').value === 'same' ? (/^image\/(jpeg|png|webp)$/.test(photoType) ? photoType : 'image/jpeg') : $('format').value;
const ext = () => ({ 'image/png': 'png', 'image/webp': 'webp' })[type()] || 'jpg';
// The chosen size: a social size, or for memes the photo's own shape (longest side up to 1600 pixels).
function sizeOf(id = $('size').value) {
  if (id === 'original') {
    if (!img) return { id, name: 'Original size', w: 1080, h: 1080 };
    const k = Math.min(1, 8000 / Math.max(img.naturalWidth, img.naturalHeight));
    return { id, name: 'Original size', w: Math.round(img.naturalWidth * k), h: Math.round(img.naturalHeight * k) };
  }
  if (id === 'photo') {
    if (!img) return { id, name: 'Square', w: 1080, h: 1080 };
    const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    return { id, name: 'Same shape as the photo', w: Math.round(img.naturalWidth * k), h: Math.round(img.naturalHeight * k) };
  }
  return SOCIAL_SIZES.find(s => s.id === id) || SOCIAL_SIZES[0];
}
const needsPhoto = () => mode !== 'quote' || opts().bg === 'photo';
// Every file is signed with the creator details, when given.
const encode = async c => addCreatorMeta(await canvasToBlob(c, type(), 0.92), creator());
const signed = () => (creator().artist ? `, signed ${creator().artist}` : '');
const nameFor = s => mode === 'text' ? `${photoName}-text${s.id === 'original' ? '' : `-${s.id}`}.${ext()}` : `${base}-${s.id === 'photo' ? 'meme' : s.id}-${s.w}x${s.h}.${ext()}`;

function draw(s, scale = 1) {
  const W = Math.round(s.w * scale), H = Math.round(s.h * scale), c = newCanvas(W, H), ctx = c.getContext('2d'), o = opts();
  if (mode === 'text') {
    if (!img) { ctx.fillStyle = '#222'; ctx.fillRect(0, 0, W, H); }
    else if (s.id === 'original' || s.id === 'photo') { ctx.imageSmoothingQuality = 'high'; ctx.drawImage(img, 0, 0, W, H); }
    else drawCover(ctx, img, W, H, focus);
    c.boxes = Object.fromEntries(drawTextBoxes(ctx, W, H, texts.filter(t => t.text.trim())).map((b, i) => [`t${i}`, b]));
  } else if (mode === 'meme') {
    if (img) drawCover(ctx, img, W, H, focus); else { ctx.fillStyle = '#222'; ctx.fillRect(0, 0, W, H); }
    c.boxes = drawMemeText(ctx, W, H, o.top, o.bottom, o.size, moved.top, moved.bottom);
  } else c.boxes = { quote: drawQuoteCard(ctx, W, H, o, img, focus, s.safe) };
  return c;
}

// The live preview, and the real file in the background, so its size and download are ready.
function show() {
  const s = sizeOf(), ready = !needsPhoto() || img;
  $('stagehint').hidden = ready; $('cardview').hidden = !ready;
  if (!ready) return;
  const p = draw(s, Math.min(1, PREVIEW / Math.max(s.w, s.h))), c = $('card');
  c.width = p.width; c.height = p.height; const cx = c.getContext('2d'); cx.drawImage(p, 0, 0); boxes = p.boxes;
  // The chosen text gets a dashed frame in the preview only.
  const b = mode === 'text' && boxes[`t${shownIndex(sel)}`];
  if (b) { cx.save(); cx.setLineDash([6, 4]); cx.lineWidth = 2; cx.strokeStyle = 'rgba(0,0,0,.6)'; cx.strokeRect(b.x * c.width, b.y * c.height, b.w * c.width, b.h * c.height); cx.strokeStyle = '#fff'; cx.lineDashOffset = 5; cx.strokeRect(b.x * c.width, b.y * c.height, b.w * c.width, b.h * c.height); cx.restore(); }
  $('resettext').hidden = mode === 'text' || !Object.values(moved).some(m => m.x || m.y);
  $('cardsize').textContent = `${s.name}, ${s.w} x ${s.h}`;
  $('cardweight').replaceChildren(...busy('working out the file size'));
  $('carddl').replaceChildren();
  clearTimeout(timer); const mine = ++run;
  timer = setTimeout(async () => {
    try {
      const blob = await encode(draw(s));
      if (mine !== run) return;
      $('cardweight').textContent = formatBytes(blob.size);
      if ($('carddl').firstChild) URL.revokeObjectURL($('carddl').firstChild.href);
      $('carddl').replaceChildren(Object.assign(downloadLink(blob, nameFor(s)), { textContent: 'Download', className: 'mrsave' }));
    } catch (e) { if (mine === run) $('cardweight').textContent = e.message; }
  }, 350);
}

// Drag the text with a mouse or a finger (in a meme, the caption grabbed), or move it with the arrow keys.
const inside = (b, x, y) => b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
// Texts with no words are skipped when drawn, so the box numbers on the picture can differ from the list.
const shownIndex = i => texts.slice(0, i).filter(t => t.text.trim()).length - (texts[i]?.text.trim() ? 0 : 1e9);
const listIndex = k => texts.map((t, i) => [t, i]).filter(([t]) => t.text.trim())[k]?.[1];
function grab(x, y) {
  if (mode === 'text') {
    for (let k = Object.keys(boxes).length - 1; k >= 0; k--) if (inside(boxes[`t${k}`], x, y)) { sel = listIndex(k); editor(); return `t${sel}`; }
    return null;
  }
  if (mode === 'quote') return 'quote';
  if (inside(boxes.top, x, y)) return 'top';
  if (inside(boxes.bottom, x, y)) return 'bottom';
  return y < 0.5 ? 'top' : 'bottom';
}
const shift = (which, dx, dy) => { if (which[0] === 't' && texts[+which.slice(1)]) { const t = texts[+which.slice(1)]; t.x = Math.max(0, Math.min(1, t.x + dx)); t.y = Math.max(0, Math.min(1, t.y + dy)); show(); return; } const m = moved[which]; m.x = Math.max(-0.5, Math.min(0.5, m.x + dx)); m.y = Math.max(-0.5, Math.min(0.5, m.y + dy)); show(); };
let held = null, lastKey = 'quote';
const card = $('card'), at = e => { const r = card.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
const onText = (x, y) => Object.values(boxes).some(b => inside(b, x, y));
// A finger drags only when it starts on the text, so the page still scrolls from anywhere else; a mouse can drag from anywhere.
card.addEventListener('touchstart', e => { const t = e.touches[0], r = card.getBoundingClientRect(); if (e.touches.length === 1 && onText((t.clientX - r.left) / r.width, (t.clientY - r.top) / r.height)) e.preventDefault(); }, { passive: false });
card.addEventListener('pointerdown', e => { const [x, y] = at(e); if (e.pointerType !== 'mouse' && !onText(x, y)) return; const which = grab(x, y); if (!which) return; held = { which, x, y }; lastKey = held.which; card.setPointerCapture(e.pointerId); card.classList.add('dragging'); });
card.addEventListener('pointermove', e => {
  const [x, y] = at(e);
  if (!held) { card.style.cursor = onText(x, y) ? 'move' : ''; return; }
  shift(held.which, x - held.x, y - held.y); held.x = x; held.y = y;
});
for (const t of ['pointerup', 'pointercancel']) card.addEventListener(t, () => { held = null; card.classList.remove('dragging'); });
card.addEventListener('keydown', e => {
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (!d) return;
  e.preventDefault(); shift(mode === 'text' ? `t${sel}` : mode === 'quote' ? 'quote' : lastKey === 'quote' || lastKey[0] === 't' ? 'top' : lastKey, d[0] * 0.01, d[1] * 0.01);
});
$('resettext').addEventListener('click', () => { for (const m of Object.values(moved)) { m.x = 0; m.y = 0; } show(); });

function setMode(m) {
  mode = m;
  for (const b of $('modes').children) b.setAttribute('aria-pressed', b.dataset.mode === m);
  for (const n of document.querySelectorAll('.qonly')) n.hidden = m !== 'quote';
  for (const n of document.querySelectorAll('.monly')) n.hidden = m !== 'meme';
  for (const n of document.querySelectorAll('.tonly')) n.hidden = m !== 'text';
  for (const n of document.querySelectorAll('.notext')) n.hidden = m === 'text';
  // Each mode starts from the size that suits it: the photo's own size for text, its shape for memes, a social size for quotes.
  const v = $('size').value, fixed = v !== 'photo' && v !== 'original';
  if (m === 'text' && (!fixed || v === SOCIAL_SIZES[0].id)) $('size').value = 'original';
  if (m === 'meme' && (v === 'original' || v === SOCIAL_SIZES[0].id)) $('size').value = 'photo';
  if (m === 'quote' && !fixed) $('size').value = SOCIAL_SIZES[0].id;
  if (m === 'text' && $('format').value === 'image/jpeg' && !$('format').dataset.touched) $('format').value = 'same';
  if (m !== 'text' && $('format').value === 'same') $('format').value = 'image/jpeg';
  $('format').querySelector('option[value=same]').hidden = m !== 'text';
  base = m === 'meme' ? 'meme' : m === 'text' ? 'text' : 'quote';
  $('go').textContent = m === 'meme' ? 'Make meme' : m === 'text' ? 'Save picture' : 'Make quote card';
  if (m === 'text') editor();
  syncBg(); show();
}
$('modes').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setMode(b.dataset.mode); });

let plainBg = 'color'; // the background to go back to when the photo is switched off
function syncBg() {
  const bg = $('bgtype').value;
  if (bg !== 'photo') plainBg = bg;
  $('photorow').hidden = !img; $('usephoto').checked = bg === 'photo';
  $('c2').closest('label').hidden = bg !== 'gradient';
  $('dim').closest('label').hidden = bg !== 'photo';
}
$('themes').replaceChildren(...THEMES.map((t, i) => {
  const b = el('button', { type: 'button', className: 'themechip', title: t.name }, el('span', { className: 'swatch', textContent: 'Aa' }), t.name);
  const sw = b.firstChild;
  sw.style.background = t.bg === 'gradient' ? `linear-gradient(135deg, ${t.c1}, ${t.c2})` : t.c1; sw.style.color = t.text;
  b.setAttribute('aria-pressed', i === 0);
  b.addEventListener('click', () => {
    for (const x of $('themes').children) x.setAttribute('aria-pressed', x === b);
    // With a photo behind the quote, the theme tints the photo instead of replacing it.
    const keepPhoto = img && $('bgtype').value === 'photo';
    plainBg = t.bg;
    $('bgtype').value = keepPhoto ? 'photo' : t.bg; $('c1').value = t.c1; $('c2').value = t.c2; $('tcolor').value = t.text; $('accent').value = t.accent; $('font').value = t.font;
    if (keepPhoto && +$('dim').value < 60) $('dim').value = 60;
    syncBg(); show();
  });
  return b;
}));

$('usephoto').addEventListener('change', () => { $('bgtype').value = $('usephoto').checked ? 'photo' : plainBg; syncBg(); show(); });
// The text on photo controls change the chosen text.
const T = { ttext: 'text', tfont: 'font', tbsize: 'size', tbcolor: 'color', tbstroke: 'stroke', tbstrokecolor: 'strokeColor', tbbox: 'box', tbboxcolor: 'boxColor', tbalign: 'align', trot: 'turn' };
const read = id => { const e = $(id); return id === 'tbbox' ? e.checked : id === 'tbsize' ? +e.value / 100 : id === 'tbstroke' || id === 'trot' ? +e.value : e.value; };
function editor() {
  if (sel >= texts.length) sel = texts.length - 1;
  const t = texts[sel];
  for (const [id, k] of Object.entries(T)) { const e = $(id); if (id === 'tbbox') e.checked = t[k]; else e.value = id === 'tbsize' ? Math.round(t[k] * 100) : t[k]; }
  $('trotval').textContent = `${t.turn}°`; $('tbboxcolor').closest('label').hidden = !t.box;
  $('tlist').replaceChildren(...texts.map((x, i) => { const b = el('button', { type: 'button', className: 'tchip', textContent: (x.text.trim() || 'Empty').split('\n')[0].slice(0, 18) }); b.setAttribute('aria-pressed', i === sel); b.addEventListener('click', () => { sel = i; editor(); show(); }); return b; }));
  $('tdel').hidden = texts.length < 2;
}
for (const id of Object.keys(T)) $(id).addEventListener('input', () => {
  let v = read(id);
  // Turning snaps to level near 0, and to the quarter turns.
  if (id === 'trot') { const q = Math.round(v / 90) * 90; v = Math.abs(v - q) < 3 ? q : v; $('trot').value = v; }
  texts[sel][T[id]] = v;
  if (id === 'ttext' || id === 'trot' || id === 'tbbox') editor();
  show();
});
$('tadd').addEventListener('click', () => { const t = newText(texts.length); Object.assign(t, { font: texts[sel].font, color: texts[sel].color, stroke: texts[sel].stroke, strokeColor: texts[sel].strokeColor }); texts.push(t); sel = texts.length - 1; editor(); show(); $('ttext').focus(); $('ttext').select(); });
$('tdel').addEventListener('click', () => { if (texts.length < 2) return; texts.splice(sel, 1); sel = Math.max(0, sel - 1); editor(); show(); });
$('format').addEventListener('change', () => { $('format').dataset.touched = '1'; });

for (const id of ['quote', 'author', 'handle', 'bgtype', 'c1', 'c2', 'dim', 'font', 'align', 'tcolor', 'accent', 'marks', 'stroke', 'strokecolor', 'tsize', 'top', 'bottom', 'size', 'format']) {
  $(id).addEventListener('input', () => { if (id === 'bgtype') syncBg(); show(); });
}
// Picking a photo for a quote card puts it behind the words.
$('files').addEventListener('change', async () => {
  const file = $('files').files[0];
  $('out').textContent = '';
  img = null; $('info').textContent = '';
  if (file) {
    try { img = await loadImage(file); } catch (e) { $('info').textContent = e.message; }
    if (img) { photoType = file.type; photoName = file.name.replace(/\.[^.]+$/, '').replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'photo'; focus = guessFocus(img); $('info').textContent = `${img.naturalWidth} x ${img.naturalHeight}`; if (mode === 'quote') { $('bgtype').value = 'photo'; $('c1').value = '#000000'; $('c2').value = '#000000'; $('tcolor').value = '#ffffff'; } }
  }
  syncBg(); show();
});

async function make(list) {
  const out = $('out'); out.textContent = '';
  if (needsPhoto() && !img) { out.textContent = 'Choose a photo first.'; return; }
  const btns = [$('go'), $('every')]; for (const b of btns) b.disabled = true;
  for (const s of list) {
    const li = el('li', { className: 'busy' }, ...busy(`Making ${s.name}...`)); out.append(li);
    try {
      const blob = await encode(draw(s)); // always fresh, so the latest words and creator details are in it
      li.className = ''; resultItem(li, blob, nameFor(s), `${s.name}, ${s.w} x ${s.h}, ${formatBytes(blob.size)}${signed()}`);
    } catch (e) { li.className = ''; li.textContent = `${s.name}: ${e.message}`; }
    await new Promise(r => setTimeout(r));
  }
  for (const b of btns) b.disabled = false;
  addDownloadAll(out, `${base}-all-sizes.zip`);
  out.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
}
$('go').addEventListener('click', () => { clearTimeout(timer); make([sizeOf()]); });
$('every').addEventListener('click', () => { clearTimeout(timer); make(SOCIAL_SIZES.filter(s => s.on)); });

const creator = creatorFields(() => show());
$('size').replaceChildren(el('option', { value: 'original', textContent: 'Original size of the photo' }), ...SOCIAL_SIZES.map(s => el('option', { value: s.id, textContent: `${s.name} (${s.w} x ${s.h})` })), el('option', { value: 'photo', textContent: 'Same shape as the photo' }));
// The mode to open in: from the page (the Add text to image page opens in text mode), or ?mode= in the address.
const asked = new URLSearchParams(location.search).get('mode') || document.querySelector('main').dataset.mode;
setMode(['meme', 'text'].includes(asked) ? asked : 'quote');
