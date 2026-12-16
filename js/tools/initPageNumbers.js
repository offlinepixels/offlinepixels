// Wires the add-page-numbers page: every page shows with its number drawn where it will go, tick boxes (in step with the Pages box) pick which pages get one, the tapped page shows large, and the numbered PDF comes back as a result row.
import { StandardFonts, rgb } from '../vendor/pdf-lib.esm.min.js';
import { loadPdf } from '../lib/loadPdf.js';
import { parsePageRanges } from '../lib/parsePageRanges.js';
import { pageRangeText } from '../lib/pageRangeText.js';
import { drawUprightText } from '../lib/drawUprightText.js';
import { pdfToBlob } from '../lib/pdfToBlob.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';
import { openPdfJs } from '../lib/openPdfJs.js';
import { renderPdfPage } from '../lib/renderPdfPage.js';
import { addZoom } from '../lib/addZoom.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const close = pdf => { try { Promise.resolve(pdf?.destroy()).catch(() => {}); } catch { /* closed */ } };
// none: every tick is off, which the Pages box cannot say (blank means all).
let file, pdf, cards = [], focus = 0, detail = 900, drawing = 0, none = false;

const grid = $('pagegrid'), view = $('pageview'), big = view.querySelector('canvas'), bigInfo = view.querySelector('p'), sum = $('numsum');
const zoom = addZoom(big, { onDetail: z => { const d = Math.min(3000, Math.round(900 * z)); if (d !== detail) { detail = d; showBig(); } } });

const opts = () => ({ fmt: $('style').value, where: $('where').value, size: Math.max(4, +$('size').value || 11), start: parseInt($('start').value, 10) || 0, margin: Math.max(0, +$('margin').value || 0), color: $('color').value || '#1a1a1a' });
function picked() { if (none) return []; const n = cards.length, t = $('pages').value.trim(); return t ? [...new Set(parsePageRanges(t, n))].sort((a, b) => a - b) : [...Array(n).keys()]; }
// The label each page gets, or nothing: numbers count only the picked pages, from Start at.
function labels() {
  const list = picked(), o = opts(), total = list.length + o.start - 1, out = Array(cards.length).fill('');
  list.forEach((i, k) => { out[i] = o.fmt.replace('{n}', o.start + k).replace('{total}', total); });
  return out;
}
// Draws a label onto a picture of the page the way drawUprightText puts it in the PDF: same size, edge distance and spot, as the reader sees the page.
function stamp(ctx, label, wPt, scale) {
  if (!label) return;
  const o = opts(), [v, h] = o.where.split('-'), px = o.size * scale, m = o.margin * scale, W = ctx.canvas.width, H = ctx.canvas.height;
  ctx.font = `${px}px Helvetica, Arial, sans-serif`; ctx.fillStyle = o.color; ctx.textBaseline = 'alphabetic';
  const tw = ctx.measureText(label).width, x = h === 'left' ? m : h === 'right' ? W - m - tw : (W - tw) / 2;
  ctx.fillText(label, x, v === 'top' ? m + px : H - m);
}
function paint(c, label) {
  if (!c.raw) return;
  const t = c.thumb; t.width = c.raw.width; t.height = c.raw.height;
  const ctx = t.getContext('2d'); ctx.drawImage(c.raw, 0, 0); stamp(ctx, label, c.wPt, t.width / c.wPt);
}

function refresh() {
  if (!cards.length) return;
  $('out').textContent = '';
  let list, lab;
  try { list = picked(); lab = labels(); $('pages').setCustomValidity(''); }
  catch (e) { $('pages').setCustomValidity(e.message); sum.textContent = e.message; $('go').disabled = true; return; }
  const set = new Set(list);
  cards.forEach((c, i) => {
    c.tick.checked = set.has(i); c.li.classList.toggle('skip', !set.has(i));
    c.badge.textContent = lab[i]; c.badge.hidden = !lab[i];
    paint(c, lab[i]);
  });
  $('go').disabled = !list.length;
  if (!list.length) { sum.textContent = 'Tick the pages that should get a number.'; showBig(); return; }
  const first = lab[list[0]], last = lab[list.at(-1)];
  sum.replaceChildren(el('span', {}, el('strong', { textContent: `${list.length} of ${plural(cards.length, 'page')} get a number` }), list.length > 1 ? `, from "${first}" to "${last}".` : `: "${first}".`));
  showBig();
}

function show(i) { if (i !== focus) zoom.reset(); focus = i; cards.forEach((c, k) => c.li.classList.toggle('on', k === i)); view.hidden = false; showBig(); }
async function showBig() {
  if (!pdf) return;
  const me = ++drawing, i = focus;
  let lab = ''; try { lab = labels()[i]; } catch { /* the Pages box has a typo */ }
  bigInfo.textContent = `Page ${i + 1} of ${cards.length}${lab ? `, numbered "${lab}"` : ', no number'}`;
  const page = await pdf.getPage(i + 1).catch(() => null); if (!page) return;
  const wPt = page.getViewport({ scale: 1 }).width, c = await renderPdfPage(page, 72 * detail / wPt);
  if (me !== drawing) return;
  big.width = c.width; big.height = c.height;
  const ctx = big.getContext('2d'); ctx.drawImage(c, 0, 0); stamp(ctx, lab, wPt, c.width / wPt);
}

$('file').addEventListener('change', async () => {
  $('out').textContent = ''; grid.textContent = ''; sum.textContent = ''; $('info').textContent = ''; cards = []; none = false; focus = 0;
  view.hidden = true; $('numview').hidden = true; close(pdf); pdf = null;
  file = $('file').files[0]; if (!file) return;
  const mine = file;
  pdf = await openPdfJs(file).catch(e => { sum.textContent = e.message; $('numview').hidden = false; return null; });
  if (!pdf || file !== mine) return;
  const n = pdf.numPages;
  $('info').textContent = `${plural(n, 'page')}, ${formatBytes(file.size)}`;
  cards = [...Array(n).keys()].map(i => {
    const tick = el('input', { type: 'checkbox' }), thumb = el('canvas'), badge = el('span', { className: 'part', hidden: true });
    const li = el('li', {}, el('button', { type: 'button', className: 'pg', ariaLabel: `Show page ${i + 1}` }, thumb, el('b', { textContent: i + 1 })), badge, el('label', { className: 'pgtick' }, tick, ' Number'));
    li.querySelector('.pg').onclick = () => show(i);
    tick.onchange = () => { const now = cards.map((c, k) => c.tick.checked ? k : -1).filter(k => k >= 0); none = !now.length; $('pages').value = now.length === cards.length ? '' : pageRangeText(now); refresh(); };
    return { li, tick, thumb, badge, raw: null, wPt: 1 };
  });
  grid.replaceChildren(...cards.map(c => c.li));
  $('numview').hidden = false;
  refresh(); show(0);
  for (let i = 0; i < n && i < 500; i++) {
    const page = await pdf.getPage(i + 1).catch(() => null); if (!page) continue;
    const wPt = page.getViewport({ scale: 1 }).width, c = await renderPdfPage(page, 72 * 150 / wPt).catch(() => null);
    if (file !== mine) return;
    if (!c) continue;
    Object.assign(cards[i], { raw: c, wPt });
    let lab = ''; try { lab = labels()[i]; } catch { /* typo in Pages */ }
    paint(cards[i], lab);
  }
});
for (const id of ['style', 'where', 'color']) $(id).addEventListener('input', refresh);
for (const id of ['size', 'start', 'margin']) $(id).addEventListener('input', () => { clearTimeout(refresh.t); refresh.t = setTimeout(refresh, 200); });
$('pages').addEventListener('input', () => { none = false; clearTimeout(refresh.t); refresh.t = setTimeout(refresh, 300); });
$('pickall').addEventListener('click', () => { none = false; $('pages').value = ''; refresh(); });
$('skipfirst').addEventListener('click', () => { if (cards.length < 2) return; none = false; $('pages').value = '2-'; $('start').value = '1'; refresh(); });

$('go').addEventListener('click', async () => {
  const out = $('out'); out.textContent = '';
  if (!file) return;
  $('go').disabled = true;
  try {
    const doc = await loadPdf(file), lab = labels(), o = opts();
    const font = await doc.embedFont(StandardFonts.Helvetica), hex = o.color.replace('#', '');
    const color = rgb(parseInt(hex.slice(0, 2), 16) / 255, parseInt(hex.slice(2, 4), 16) / 255, parseInt(hex.slice(4, 6), 16) / 255);
    lab.forEach((label, i) => { if (label) drawUprightText(doc.getPage(i), label, { font, size: o.size, color, where: o.where, margin: o.margin }); });
    const blob = await pdfToBlob(doc), li = el('li'), done = lab.filter(Boolean).length; out.append(li);
    resultItem(li, blob, file.name.replace(/\.pdf$/i, '') + '-numbered.pdf', `${done} of ${plural(lab.length, 'page')} numbered, ${formatBytes(blob.size)}`, { from: file.size });
  } catch (e) { out.textContent = e.message; }
  finally { $('go').disabled = false; }
});
