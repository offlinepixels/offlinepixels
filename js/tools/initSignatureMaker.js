// Wires the signature maker: draw a signature with a finger, pen, or mouse, type it in a handwriting font, or take it from a photo of paper; then save it as a see-through PNG, an SVG, or both.
import { strokeOutline } from '../lib/strokeOutline.js';
import { signatureFonts } from '../lib/signatureFonts.js';
import { cleanSignature } from '../lib/cleanSignature.js';
import { inkToTransparent } from '../lib/inkToTransparent.js';
import { trimTransparent } from '../lib/trimTransparent.js';
import { traceSvg } from '../lib/traceSvg.js';
import { loadImage } from '../lib/loadImage.js';
import { newCanvas } from '../lib/newCanvas.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const busy = text => [el('span', { className: 'spin', ariaHidden: 'true' }), text];
const pad = $('pad'), PW = 1400, PH = 600;
pad.width = PW; pad.height = PH;
let strokes = [], live = null, photo = null, made = null, timer, run = 0;
const mode = () => document.querySelector('input[name=mode]:checked').value;
const ink = () => document.querySelector('input[name=ink]:checked')?.value === 'own' ? $('owncolor').value : document.querySelector('input[name=ink]:checked')?.value || '#111111';
const pen = () => 3 + +$('pen').value * 1.6;
const outW = () => +$('size').value;
const white = () => $('bg').value === 'white';
const fmt = () => $('format').value;

// Drawing: each stroke keeps its points and the line width at each, thinner where the hand moves fast (or by pen pressure).
function padPoint(e) { const r = pad.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * PW, y: (e.clientY - r.top) / r.height * PH, t: e.timeStamp, p: e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 0 }; }
function addPoint(raw) {
  const s = live, last = s.pts[s.pts.length - 1];
  if (last && Math.hypot(raw.x - last.x, raw.y - last.y) < 1.5) return;
  const x = last ? last.x * 0.35 + raw.x * 0.65 : raw.x, y = last ? last.y * 0.35 + raw.y * 0.65 : raw.y;
  const speed = last ? Math.hypot(x - last.x, y - last.y) / Math.max(1, raw.t - s.t) : 0;
  // Widths are kept relative to the pen, so the Thickness slider changes the whole signature.
  const goal = raw.p ? 0.4 + raw.p * 1.2 : Math.min(1.35, Math.max(0.45, 1.35 - speed * 0.22));
  s.pts.push({ x, y, w: last ? last.w * 0.7 + goal * 0.3 : goal }); s.t = raw.t;
}
pad.addEventListener('pointerdown', e => { if (mode() !== 'draw') return; pad.setPointerCapture(e.pointerId); live = { pts: [], t: e.timeStamp }; strokes.push(live); addPoint(padPoint(e)); drawPad(); });
pad.addEventListener('pointermove', e => { if (!live) return; for (const c of e.getCoalescedEvents?.() || [e]) addPoint(padPoint(c)); drawPad(); });
for (const t of ['pointerup', 'pointercancel']) pad.addEventListener(t, () => { if (!live) return; live = null; changed(); });
const abs = s => s.pts.map(p => ({ x: p.x, y: p.y, w: p.w * pen() }));
function drawPad() {
  const ctx = pad.getContext('2d'); ctx.clearRect(0, 0, PW, PH); ctx.fillStyle = ink();
  for (const s of strokes) if (s.pts.length) ctx.fill(new Path2D(strokeOutline(abs(s))));
  $('padhint').hidden = strokes.length > 0;
}
$('undo').addEventListener('click', () => { strokes.pop(); drawPad(); changed(); });
$('clear').addEventListener('click', () => { strokes = []; drawPad(); changed(); });

// The drawn strokes' outer edges, so the saved file is cut tight around the signature.
function bounds() {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const s of strokes) for (const p of abs(s)) { x0 = Math.min(x0, p.x - p.w); y0 = Math.min(y0, p.y - p.w); x1 = Math.max(x1, p.x + p.w); y1 = Math.max(y1, p.y + p.w); }
  if (x1 < 0) return null;
  const m = Math.max(x1 - x0, y1 - y0) * 0.04 + pen();
  return { x: x0 - m, y: y0 - m, w: x1 - x0 + 2 * m, h: y1 - y0 + 2 * m };
}

// Typing: the name in the chosen handwriting font.
const fonts = signatureFonts();
$('fonts').replaceChildren(...fonts.map((f, i) => {
  const input = el('input', { type: 'radio', name: 'font', value: f, checked: i === 0 });
  input.addEventListener('change', changed);
  const sample = el('span', { className: 'fontsample' }); sample.style.fontFamily = `"${f}", cursive`;
  return el('label', { className: 'fontpick' }, input, sample);
}));
function samples() { for (const s of document.querySelectorAll('.fontsample')) s.textContent = $('name').value.trim() || 'Your Name'; }
function typed() {
  const text = $('name').value.trim(); if (!text) return null;
  const font = `"${document.querySelector('input[name=font]:checked').value}", cursive`, size = 200;
  const m = newCanvas(1, 1).getContext('2d'); m.font = `${size}px ${font}`;
  const c = newCanvas(m.measureText(text).width + size, size * 2), ctx = c.getContext('2d');
  ctx.font = `${size}px ${font}`; ctx.fillStyle = ink(); ctx.textBaseline = 'middle'; ctx.fillText(text, size / 2, size);
  return trimTransparent(c);
}

// From a photo: the paper is cleaned up and made see-through, the ink put in the chosen color.
$('files').addEventListener('change', async () => {
  const file = $('files').files[0]; photo = null;
  if (file) {
    if (mode() !== 'photo') { document.querySelector('input[name=mode][value=photo]').checked = true; modes(); }
    try { photo = await loadImage(file); $('info').textContent = `${photo.naturalWidth} x ${photo.naturalHeight}, ${formatBytes(file.size)}`; } catch (e) { $('info').textContent = e.message; }
  }
  changed();
});
const fromPhoto = () => photo && trimTransparent(inkToTransparent(cleanSignature(photo, { trim: true }), ink()));

// The signature as a see-through canvas, outW pixels wide; drawn strokes are redrawn at that size so they stay sharp.
function inkCanvas() {
  if (mode() === 'draw') {
    const b = bounds(); if (!b) return null;
    const k = outW() / b.w, c = newCanvas(outW(), b.h * k), ctx = c.getContext('2d'); ctx.fillStyle = ink();
    for (const s of strokes) ctx.fill(new Path2D(strokeOutline(abs(s), k, b.x, b.y)));
    return c;
  }
  const src = mode() === 'type' ? typed() : fromPhoto();
  return src && newCanvas(outW(), src.height * outW() / src.width, src);
}
const withBackground = c => { if (!white()) return c; const o = newCanvas(c.width, c.height), x = o.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, o.width, o.height); x.drawImage(c, 0, 0); return o; };
const pngOf = c => new Promise((res, rej) => withBackground(c).toBlob(b => (b ? res(b) : rej(new Error('This browser could not save the picture.'))), 'image/png'));
// SVG: drawn strokes are written as shapes directly; typed and photo signatures are traced into shapes.
async function svgOf(c) {
  const head = (w, h) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${white() ? `<rect width="${w}" height="${h}" fill="#fff"/>` : ''}`;
  if (mode() === 'draw') {
    const b = bounds(), k = outW() / b.w, w = Math.round(outW()), h = Math.round(b.h * k);
    return new Blob([head(w, h) + `<g fill="${ink()}">` + strokes.map(s => `<path d="${strokeOutline(abs(s), k, b.x, b.y)}"/>`).join('') + '</g></svg>'], { type: 'image/svg+xml' });
  }
  const solid = newCanvas(c.width, c.height, c), x = solid.getContext('2d'), id = x.getImageData(0, 0, c.width, c.height);
  for (let i = 3; i < id.data.length; i += 4) id.data[i] = id.data[i] > 110 ? 255 : 0;
  x.putImageData(id, 0, 0);
  const traced = await (await traceSvg(solid, 2, 0.5)).text(); // lower detail smooths the curves of handwriting
  const shapes = traced.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/<path[^>]*opacity="0"[^>]*\/>/g, '');
  return new Blob([head(c.width, c.height) + shapes + '</svg>'], { type: 'image/svg+xml' });
}

const key = () => JSON.stringify([mode(), mode() === 'draw' ? strokes.map(s => s.pts.length) : mode() === 'type' ? [$('name').value, document.querySelector('input[name=font]:checked')?.value] : $('files').files[0]?.name, ink(), outW(), white(), fmt(), $('pen').value]);
async function make() {
  const k = key();
  if (made && made.key === k) return made;
  const c = inkCanvas(); if (!c) return null;
  const png = fmt() !== 'svg' ? await pngOf(c) : null, svg = fmt() !== 'png' ? await svgOf(c) : null;
  made = { key: k, c, png, svg };
  return made;
}
function preview(c) {
  const p = $('sigprev'); if (!c) { p.hidden = true; return; }
  const s = Math.min(1, 900 / c.width); p.width = c.width * s; p.height = c.height * s;
  const x = p.getContext('2d'); x.clearRect(0, 0, p.width, p.height); x.drawImage(withBackground(c), 0, 0, p.width, p.height); p.hidden = false;
}
const summary = m => [m.png && `PNG ${m.c.width} x ${m.c.height}, ${formatBytes(m.png.size)}`, m.svg && `SVG ${formatBytes(m.svg.size)}`].filter(Boolean).join('. ') + (white() ? ', white background.' : ', see-through background.');
function changed() {
  clearTimeout(timer); const mine = ++run;
  const empty = mode() === 'draw' ? !strokes.length : mode() === 'type' ? !$('name').value.trim() : !photo;
  $('go').disabled = empty;
  if (empty) { preview(null); $('sigsum').textContent = { draw: 'Sign in the box above.', type: 'Type your name.', photo: 'Choose a photo of your signature on white paper.' }[mode()]; return; }
  $('sigsum').replaceChildren(...busy('Making the files...'));
  timer = setTimeout(async () => {
    try { const m = await make(); if (mine !== run || !m) return; preview(m.c); $('sigsum').textContent = summary(m); }
    catch (e) { if (mine === run) $('sigsum').textContent = e.message; }
  }, mode() === 'draw' ? 250 : 400);
}

function modes() {
  const m = mode();
  $('drawpanel').hidden = m !== 'draw'; $('typepanel').hidden = m !== 'type'; $('photopanel').hidden = m !== 'photo'; $('penrow').hidden = m !== 'draw';
  changed();
}
for (const r of document.querySelectorAll('input[name=mode]')) r.addEventListener('change', modes);
for (const r of document.querySelectorAll('input[name=ink]')) r.addEventListener('change', () => { drawPad(); changed(); });
$('owncolor').addEventListener('input', () => { document.querySelector('input[name=ink][value=own]').checked = true; drawPad(); changed(); });
$('name').addEventListener('input', () => { samples(); changed(); });
for (const id of ['size', 'bg', 'format']) $(id).addEventListener('input', changed);
$('pen').addEventListener('input', () => { drawPad(); changed(); });

$('go').addEventListener('click', async () => {
  const out = $('out'); out.textContent = '';
  clearTimeout(timer); run++;
  const go = $('go'), label = go.innerHTML; go.disabled = true; go.replaceChildren(...busy('Saving...'));
  try {
    const m = await make();
    if (!m) { out.textContent = $('sigsum').textContent; }
    else {
      if (m.png) resultItem(out.appendChild(el('li')), m.png, 'signature.png', `PNG, ${m.c.width} x ${m.c.height}, ${white() ? 'white' : 'see-through'} background, ${formatBytes(m.png.size)}`);
      if (m.svg) resultItem(out.appendChild(el('li')), m.svg, 'signature.svg', `SVG, sharp at any size, ${formatBytes(m.svg.size)}`);
      if (m.png && m.svg) addDownloadAll(out, 'signature.zip');
      $('sigsum').textContent = summary(m);
    }
  } catch (e) { out.textContent = e.message; }
  go.innerHTML = label; go.disabled = false;
});

samples(); drawPad(); modes();
