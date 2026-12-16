// Wires the add-text-to-pdf page: a label such as "Exhibit {n}" goes on the ticked pages, counting up. Every page shows its label where it will land; on the large view people drag the label (or tap a spot) to move it on every page or on this page only, and can give one page its own text.
import { StandardFonts, rgb } from '../vendor/pdf-lib.esm.min.js';
import { loadPdf } from '../lib/loadPdf.js';
import { parsePageRanges } from '../lib/parsePageRanges.js';
import { pageRangeText } from '../lib/pageRangeText.js';
import { pdfToBlob } from '../lib/pdfToBlob.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';
import { openPdfJs } from '../lib/openPdfJs.js';
import { renderPdfPage } from '../lib/renderPdfPage.js';
import { labelBox } from '../lib/labelBox.js';
import { countLabel } from '../lib/countLabel.js';
import { drawPdfLabel } from '../lib/drawPdfLabel.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const close = pdf => { try { Promise.resolve(pdf?.destroy()).catch(() => {}); } catch { /* closed */ } };
const clamp = v => Math.max(0, Math.min(1, v));
// all: a spot dragged for every page (null means the Position menu). own: spots and texts for single pages. none: every tick is off.
let file, pdf, cards = [], focus = 0, drawing = 0, none = false, all = null, own = {}, words = {}, only = false, bigRaw = null, bigW = 1;
const KEY = 'add-text-pdf:spots', fileKey = f => `${f.name}|${f.size}|${f.lastModified}`;
const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify({ file: fileKey(file), all, own, words })); } catch { /* storage full or off */ } };
const load = () => { try { const v = JSON.parse(sessionStorage.getItem(KEY)); if (v?.file === fileKey(file)) ({ all, own, words } = v); } catch { /* none kept */ } };

const grid = $('pagegrid'), view = $('pageview'), big = $('bigcanvas'), bigInfo = $('biginfo'), sum = $('txtsum'), measure = document.createElement('canvas').getContext('2d');
const opts = () => ({ tpl: $('tpl').value, count: $('count').value, start: parseInt($('start').value, 10) || 0, where: $('where').value, size: Math.max(4, +$('size').value || 14), bold: $('font').value === 'bold', color: $('color').value || '#b42318', box: $('box').value, margin: Math.max(0, +$('margin').value || 0) });
const cssFont = (o, px) => `${o.bold ? '700 ' : ''}${px}px Helvetica, Arial, sans-serif`;
function picked() { if (none) return []; const n = cards.length, t = $('pages').value.trim(); return t ? [...new Set(parsePageRanges(t, n))].sort((a, b) => a - b) : [...Array(n).keys()]; }
// The label of each page: the page's own text if it has one, else the pattern with {n} counting the ticked pages.
function labels() {
  const list = picked(), o = opts(), total = list.length + o.start - 1, out = Array(cards.length).fill('');
  list.forEach((i, k) => { out[i] = words[i] ?? o.tpl.replaceAll('{n}', countLabel(o.start + k, o.count)).replaceAll('{total}', countLabel(total, o.count)).replaceAll('{page}', i + 1); });
  return out;
}
// The label's box in points, as the reader sees the page.
function boxFor(label, o) { measure.font = cssFont(o, 100); return labelBox(measure.measureText(label).width * o.size / 100, o.size); }
// Where the label's top left corner sits, as a share of the page: this page's own spot, the dragged spot for all, or the Position menu.
function spot(i, label, W, H) {
  if (own[i]) return own[i];
  if (all) return all;
  const o = opts(), b = boxFor(label, o), [v, h] = o.where.split('-');
  const x = h === 'left' ? o.margin : h === 'right' ? W - o.margin - b.w : (W - b.w) / 2;
  const y = v === 'top' ? o.margin : v === 'bottom' ? H - o.margin - b.h : (H - b.h) / 2;
  return { x: clamp(x / W), y: clamp(y / H) };
}
// Draws a label on a picture of the page, with the same box and spot as in the PDF.
function stamp(ctx, i, label, W, H) {
  if (!label) return null;
  const o = opts(), b = boxFor(label, o), s = ctx.canvas.width / W, p = spot(i, label, W, H);
  const x = p.x * ctx.canvas.width, y = p.y * ctx.canvas.height, w = b.w * s, h = b.h * s;
  if (o.box !== 'none') {
    ctx.fillStyle = o.box === 'solid' ? o.color : '#fff'; ctx.fillRect(x, y, w, h);
    if (o.box === 'outline') { ctx.strokeStyle = o.color; ctx.lineWidth = Math.max(0.75, o.size / 12) * s; ctx.strokeRect(x, y, w, h); }
  }
  ctx.font = cssFont(o, o.size * s); ctx.fillStyle = o.box === 'solid' ? '#fff' : o.color; ctx.textBaseline = 'alphabetic';
  ctx.fillText(label, x + b.pad * s, y + h - b.base * s);
  return { x, y, w, h };
}
function paint(c, label, i) {
  if (!c.raw) return;
  const t = c.thumb; t.width = c.raw.width; t.height = c.raw.height;
  const ctx = t.getContext('2d'); ctx.drawImage(c.raw, 0, 0); stamp(ctx, i, label, c.W, c.H);
}

// The folded settings bar says what is set, so people can tell without opening it.
function foldNow() {
  const o = opts(), pick = id => $(id).selectedOptions[0]?.textContent || '';
  $('foldnow').textContent = `"${o.tpl}", counts ${pick('count').replace(/, \w+$/, '...')}, ${pick('where').toLowerCase()}, ${o.size} pt`;
}
function refresh() {
  foldNow();
  if (!cards.length) return;
  $('out').textContent = '';
  let list, lab;
  try { list = picked(); lab = labels(); $('pages').setCustomValidity(''); }
  catch (e) { $('pages').setCustomValidity(e.message); sum.textContent = e.message; $('go').disabled = true; return; }
  const set = new Set(list);
  cards.forEach((c, i) => {
    c.tick.checked = set.has(i); c.li.classList.toggle('skip', !set.has(i));
    const mine = set.has(i) && (own[i] || words[i] != null);
    c.badge.textContent = lab[i] ? (mine ? `${lab[i]} (own)` : lab[i]) : ''; c.badge.hidden = !lab[i];
    c.li.classList.toggle('mine', !!mine);
    paint(c, lab[i], i);
  });
  $('go').disabled = !list.length;
  if (!list.length) { sum.textContent = 'Tick the pages that should get the text.'; drawBig(); return; }
  const first = lab[list[0]], last = lab[list.at(-1)], spots = list.filter(i => own[i]).length, texts = list.filter(i => words[i] != null).length;
  const extra = [spots && `${plural(spots, 'page')} with its own spot`, texts && `${plural(texts, 'page')} with its own text`].filter(Boolean).join(', ');
  sum.replaceChildren(el('span', {}, el('strong', { textContent: `${list.length} of ${plural(cards.length, 'page')} get text` }), list.length > 1 && first !== last ? `, from "${first}" to "${last}".` : `: "${first}".`, extra ? ` ${extra[0].toUpperCase()}${extra.slice(1)}.` : ''));
  drawBig();
}

function show(i) {
  focus = i; cards.forEach((c, k) => c.li.classList.toggle('on', k === i)); view.hidden = false; bigRaw = null; showBig();
  // Keeps the tapped page in sight in the strip, without scrolling the page itself.
  const li = cards[i]?.li, strip = grid; if (li) strip.scrollTo({ left: li.offsetLeft - (strip.clientWidth - li.offsetWidth) / 2, behavior: 'smooth' });
}
async function showBig() {
  if (!pdf) return;
  const me = ++drawing, i = focus, page = await pdf.getPage(i + 1).catch(() => null); if (!page) return;
  const vp = page.getViewport({ scale: 1 }), c = await renderPdfPage(page, 72 * Math.min(1400, Math.max(600, view.clientWidth * devicePixelRatio)) / vp.width);
  if (me !== drawing) return;
  bigRaw = c; bigW = vp.width; cards[i].W = vp.width; cards[i].H = vp.height;
  drawBig();
}
// Redraws the large view from the kept page picture, so dragging stays smooth.
function drawBig() {
  if (!bigRaw) return;
  const i = focus, c = cards[i];
  let lab = ''; try { lab = labels()[i]; } catch { /* typo in Pages */ }
  big.width = bigRaw.width; big.height = bigRaw.height;
  const ctx = big.getContext('2d'); ctx.drawImage(bigRaw, 0, 0);
  big.hit = stamp(ctx, i, lab, c.W, c.H);
  big.classList.toggle('canmove', !!lab);
  bigInfo.textContent = `Page ${i + 1} of ${cards.length}${lab ? `: "${lab}"${own[i] ? ', its own spot' : ''}` : ', no text (ticked off)'}`;
  $('owntext').value = words[i] ?? ''; $('owntext').disabled = !lab && words[i] == null;
  $('owntext').placeholder = lab && words[i] == null ? lab : 'Same as the other pages';
  $('resetone').disabled = !own[i] && words[i] == null;
}

// Moving: drag the label, or tap a spot to put it there. "This page only" moves just this page.
function moveTo(i, x, y) {
  const p = { x: clamp(x), y: clamp(y) };
  if (only) own[i] = p; else { all = p; }
  drawBig();
}
let drag = null;
big.addEventListener('pointerdown', e => {
  if (!big.hit) return;
  const r = big.getBoundingClientRect(), k = big.width / r.width, px = (e.clientX - r.left) * k, py = (e.clientY - r.top) * k, h = big.hit;
  const inside = px >= h.x - 8 && px <= h.x + h.w + 8 && py >= h.y - 8 && py <= h.y + h.h + 8;
  // Grabbing the label keeps the spot under the finger; tapping elsewhere centers the label there.
  drag = { dx: inside ? px - h.x : h.w / 2, dy: inside ? py - h.y : h.h / 2, k, w: h.w, h: h.h };
  big.setPointerCapture(e.pointerId); e.preventDefault();
  move(e);
});
function move(e) {
  if (!drag) return;
  const r = big.getBoundingClientRect(), px = (e.clientX - r.left) * drag.k - drag.dx, py = (e.clientY - r.top) * drag.k - drag.dy;
  moveTo(focus, Math.min(px, big.width - drag.w) / big.width, Math.min(py, big.height - drag.h) / big.height);
}
big.addEventListener('pointermove', move);
const drop = () => { if (!drag) return; drag = null; save(); refresh(); };
big.addEventListener('pointerup', drop); big.addEventListener('pointercancel', drop);
// Arrow keys nudge the label, a little or (with Shift) a lot.
big.addEventListener('keydown', e => {
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (!d || !big.hit) return;
  e.preventDefault();
  const s = e.shiftKey ? 0.05 : 0.005, h = big.hit;
  moveTo(focus, h.x / big.width + d[0] * s, h.y / big.height + d[1] * s); save(); refresh();
});

$('file').addEventListener('change', async () => {
  $('out').textContent = ''; grid.textContent = ''; sum.textContent = ''; $('info').textContent = ''; cards = []; none = false; focus = 0;
  all = null; own = {}; words = {}; bigRaw = null;
  view.hidden = true; $('txtview').hidden = true; $('stagehint').hidden = false; close(pdf); pdf = null;
  file = $('file').files[0]; if (!file) return;
  const mine = file;
  pdf = await openPdfJs(file).catch(e => { sum.textContent = e.message; $('txtview').hidden = false; return null; });
  if (!pdf || file !== mine) return;
  const n = pdf.numPages;
  $('info').textContent = `${plural(n, 'page')}, ${formatBytes(file.size)}`;
  load();
  cards = [...Array(n).keys()].map(i => {
    const tick = el('input', { type: 'checkbox' }), thumb = el('canvas'), badge = el('span', { className: 'part', hidden: true });
    const li = el('li', {}, el('button', { type: 'button', className: 'pg', ariaLabel: `Show page ${i + 1}` }, thumb, el('b', { textContent: i + 1 })), badge, el('label', { className: 'pgtick' }, tick, ' Add text'));
    li.querySelector('.pg').onclick = () => show(i);
    tick.onchange = () => { const now = cards.map((c, k) => c.tick.checked ? k : -1).filter(k => k >= 0); none = !now.length; $('pages').value = now.length === cards.length ? '' : pageRangeText(now); refresh(); };
    return { li, tick, thumb, badge, raw: null, W: 612, H: 792 };
  });
  grid.replaceChildren(...cards.map(c => c.li));
  $('txtview').hidden = false; $('stagehint').hidden = true;
  // On a phone the settings fold away once a PDF is in, so the pages show right under the picker; one tap opens them again.
  if (matchMedia('(max-width: 859px)').matches) document.querySelector('.sidefold').open = false;
  refresh(); show(0);
  for (let i = 0; i < n && i < 500; i++) {
    const page = await pdf.getPage(i + 1).catch(() => null); if (!page) continue;
    const vp = page.getViewport({ scale: 1 }), c = await renderPdfPage(page, 72 * 150 / vp.width).catch(() => null);
    if (file !== mine) return;
    if (!c) continue;
    Object.assign(cards[i], { raw: c, W: vp.width, H: vp.height });
    let lab = ''; try { lab = labels()[i]; } catch { /* typo in Pages */ }
    paint(cards[i], lab, i);
  }
});

for (const id of ['count', 'font', 'color', 'box']) $(id).addEventListener('input', refresh);
// Picking a position from the menu puts every page there again, except pages moved on their own.
$('where').addEventListener('input', () => { all = null; save(); refresh(); });
for (const id of ['tpl', 'start', 'size', 'margin']) $(id).addEventListener('input', () => { clearTimeout(refresh.t); refresh.t = setTimeout(refresh, 200); });
$('pages').addEventListener('input', () => { none = false; clearTimeout(refresh.t); refresh.t = setTimeout(refresh, 300); });
$('pickall').addEventListener('click', () => { none = false; $('pages').value = ''; refresh(); });
$('firstonly').addEventListener('click', () => { if (!cards.length) return; none = false; $('pages').value = '1'; refresh(); });
for (const b of document.querySelectorAll('#movemode .modechip')) b.addEventListener('click', () => {
  only = b.dataset.mode === 'one';
  for (const x of document.querySelectorAll('#movemode .modechip')) x.setAttribute('aria-pressed', String(x === b));
});
$('owntext').addEventListener('input', () => { const v = $('owntext').value; if (v.trim()) words[focus] = v; else delete words[focus]; save(); clearTimeout(refresh.t); refresh.t = setTimeout(refresh, 200); });
$('resetone').addEventListener('click', () => { delete own[focus]; delete words[focus]; save(); refresh(); });
$('resetall').addEventListener('click', () => { all = null; own = {}; words = {}; save(); refresh(); });

$('go').addEventListener('click', async () => {
  const out = $('out'); out.textContent = '';
  if (!file) return;
  $('go').disabled = true;
  try {
    const doc = await loadPdf(file), lab = labels(), o = opts();
    const font = await doc.embedFont(o.bold ? StandardFonts.HelveticaBold : StandardFonts.Helvetica), hex = o.color.replace('#', '');
    const color = rgb(parseInt(hex.slice(0, 2), 16) / 255, parseInt(hex.slice(2, 4), 16) / 255, parseInt(hex.slice(4, 6), 16) / 255);
    lab.forEach((label, i) => {
      if (!label) return;
      const page = doc.getPage(i), crop = page.getCropBox(), side = page.getRotation().angle % 180 !== 0;
      const p = spot(i, label, side ? crop.height : crop.width, side ? crop.width : crop.height);
      drawPdfLabel(page, label, { x: p.x, y: p.y, font, size: o.size, color, box: o.box });
    });
    const blob = await pdfToBlob(doc), li = el('li'), done = lab.filter(Boolean).length; out.append(li);
    resultItem(li, blob, file.name.replace(/\.pdf$/i, '') + '-labeled.pdf', `Text on ${done} of ${plural(lab.length, 'page')}, ${formatBytes(blob.size)}`, { from: file.size });
  } catch (e) { out.textContent = e.message; }
  finally { $('go').disabled = false; }
});

foldNow();
