// Wires the split-pdf page: keep pages, remove pages, save every page as its own PDF, split into batches of N pages, or build your own groups (like pages 1 and 5 together). A plain sentence says what each choice will do with this PDF, and every page wears the color of the new PDF it goes into. Every page shows as a thumbnail with a tick box that stays in step with the Pages box, the tapped page shows large with zoom, and the result (its pages in order and its size) shows before Split is pressed.
import { PDFDocument } from '../vendor/pdf-lib.esm.min.js';
import { loadPdf } from '../lib/loadPdf.js';
import { parsePageRanges } from '../lib/parsePageRanges.js';
import { pageRangeText } from '../lib/pageRangeText.js';
import { pdfToBlob } from '../lib/pdfToBlob.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';
import { sizeChange } from '../lib/sizeChange.js';
import { openPdfJs } from '../lib/openPdfJs.js';
import { renderPdfPage } from '../lib/renderPdfPage.js';
import { addZoom } from '../lib/addZoom.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const busy = text => [el('span', { className: 'spin', ariaHidden: 'true' }), text];
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const close = pdf => { try { Promise.resolve(pdf?.destroy()).catch(() => {}); } catch { /* closed */ } };
// One color per part, so the pages of each new PDF are easy to tell apart. Light colors get dark text.
const PALETTE = ['#2e86de', '#e67e22', '#17a589', '#8e44ad', '#e84393', '#d4ac0d', '#16a2b8', '#6d4c41', '#5b6cf2', '#7cb342'];
const LIGHT = new Set(['#d4ac0d', '#7cb342', '#16a2b8']);
const IN = '#17a589';
const TICK = { keep: 'Keep', remove: 'Remove', each: 'Save', every: 'Include' };
const colorOf = k => PALETTE[k % PALETTE.length];
// My own groups: the page text of each new PDF, and the one that ticks add to.
let groups = ['', ''], active = 0;
let file, src, pdf, cards = [], focus = 0, version = 0, timer, plan = null, detail = 900, drawing = 0;

const legend = $('partlist'), grid = $('pagegrid'), view = $('pageview'), big = view.querySelector('canvas'), bigInfo = view.querySelector('p'), sum = $('splitsum'), order = $('outstrip');
const zoom = addZoom(big, { onDetail: z => { const d = Math.min(3000, Math.round(900 * z)); if (d !== detail) { detail = d; showBig(); } } });

async function pagesToPdf(idx) {
  const doc = await PDFDocument.create();
  for (const p of await doc.copyPages(src, idx)) doc.addPage(p);
  return pdfToBlob(doc);
}
// What Split will make right now: the pages of each new PDF, and each one's color number (cols), which stays with a group even when an earlier group is empty.
function current() {
  const n = src.getPageCount(), mode = $('mode').value;
  if (mode === 'groups') {
    const outs = [], cols = [];
    groups.forEach((t, k) => {
      let idx;
      try { idx = t.trim() ? parsePageRanges(t, n) : []; } catch (e) { throw new Error(`PDF ${k + 1}: ${e.message}`); }
      if (idx.length) { outs.push(idx); cols.push(k); }
    });
    return { n, mode, picked: outs.flat(), outs, cols };
  }
  const text = $('pages').value.trim(), picked = text ? parsePageRanges(text, n) : [...Array(n).keys()];
  let outs;
  if (mode === 'each') outs = picked.map(i => [i]);
  else if (mode === 'every') { const k = Math.max(1, Math.round(+$('every').value) || 1); outs = []; for (let i = 0; i < picked.length; i += k) outs.push(picked.slice(i, i + k)); }
  else outs = [mode === 'keep' ? picked : [...Array(n).keys()].filter(i => !picked.includes(i))];
  return { n, mode, picked, outs, cols: outs.map((_, k) => k) };
}
// One plain sentence on what the chosen action does, using this PDF's page count.
function help(n) {
  const k = Math.max(1, Math.round(+$('every').value) || 1), batches = Math.ceil(n / k);
  return {
    keep: `Picks the pages you tick or type and puts them in one new PDF. Example: "1, 5" gives one PDF with page 1 and page 5.`,
    remove: `Takes out the pages you tick or type and keeps the rest in one new PDF. Example: "2-3" leaves ${plural(Math.max(0, n - 2), 'page')}.`,
    each: `Every page becomes its own PDF: ${plural(n, 'page')} give ${plural(n, 'PDF')}.`,
    every: `Cuts the PDF into equal batches of ${plural(k, 'page')}: ${k === 1 ? 'page 1, page 2, page 3' : `pages 1-${k}, ${k + 1}-${2 * k}`} and so on. Here that makes ${plural(batches, 'PDF')}.`,
    groups: 'You make each new PDF yourself. Tap a PDF below, then tick its pages in the preview, or type them: "1, 5" puts page 1 and page 5 together. Add as many PDFs as you need.',
  }[$('mode').value];
}
// The group rows: color, name (tap to choose it for ticking), its pages, and a remove button.
function drawGroups() {
  $('grouplist').replaceChildren(...groups.map((t, k) => {
    const pick = el('button', { type: 'button', className: 'gname', textContent: `PDF ${k + 1}`, ariaPressed: String(k === active), title: 'Tick pages in the preview to add them to this PDF' });
    const box = el('input', { type: 'text', value: t, placeholder: k ? 'e.g. 2-4' : 'e.g. 1, 5', ariaLabel: `Pages for PDF ${k + 1}` });
    const del = el('button', { type: 'button', className: 'gdel', textContent: 'Remove', hidden: groups.length < 2 });
    pick.onclick = () => { active = k; drawGroups(); refresh(); };
    box.onfocus = () => { if (active !== k) { active = k; [...$('grouplist').children].forEach((li, j) => { li.classList.toggle('on', j === k); li.querySelector('.gname').ariaPressed = String(j === k); }); refresh(); } };
    box.oninput = () => { groups[k] = box.value; clearTimeout(refresh.t); refresh.t = setTimeout(refresh, 300); };
    del.onclick = () => { groups.splice(k, 1); active = Math.min(active, groups.length - 1); drawGroups(); refresh(); };
    const li = el('li', { className: k === active ? 'on' : '' }, el('i', { style: `background:${colorOf(k)}` }), pick, box, del);
    return li;
  }));
}
$('addgroup').addEventListener('click', () => { groups.push(''); active = groups.length - 1; drawGroups(); refresh(); $('grouplist').lastChild?.querySelector('input').focus(); });
drawGroups();

// Ticks, dimming, and the result strip follow the plan; the sizes are worked out a moment later.
function refresh() {
  if (!src) return;
  const me = ++version;
  plan = null; clearTimeout(timer); $('out').textContent = '';
  let c;
  const mode = $('mode').value;
  $('modehelp').textContent = help(src.getPageCount());
  $('everyRow').hidden = mode !== 'every'; $('groupsRow').hidden = mode !== 'groups'; $('pagesRow').hidden = mode === 'groups';
  try { c = current(); $('pages').setCustomValidity(''); }
  catch (e) { $('pages').setCustomValidity(e.message); sum.replaceChildren(e.message); order.textContent = ''; legend.hidden = true; $('go').disabled = true; return; }
  // In groups mode the tick boxes belong to the chosen PDF; otherwise to the Pages box.
  const set = new Set(c.mode === 'groups' ? (c.outs[c.cols.indexOf(active)] || []) : c.picked), used = new Set(c.outs.flat());
  // Each page shows which new PDF it goes into, in that PDF's color: "PDF 2" when there are several, "In" when there is one.
  const partOf = new Map(), many = c.outs.length > 1 || c.mode === 'groups';
  c.outs.forEach((idx, k) => idx.forEach(i => { if (!partOf.has(i)) partOf.set(i, c.cols[k]); }));
  cards.forEach((card, i) => {
    card.tick.checked = set.has(i); card.label.lastChild.textContent = c.mode === 'groups' ? ` PDF ${active + 1}` : ` ${TICK[c.mode]}`;
    card.li.classList.toggle('gone', !used.has(i));
    const k = partOf.get(i), col = k === undefined ? '' : many ? colorOf(k) : IN;
    card.part.textContent = k === undefined ? '' : many ? `PDF ${k + 1}` : 'In';
    card.part.hidden = k === undefined;
    card.li.style.setProperty('--pc', col || 'transparent');
    card.li.classList.toggle('inpart', k !== undefined);
    card.li.classList.toggle('lightpc', LIGHT.has(col));
  });
  const empty = !c.outs.length || !c.outs[0].length;
  $('go').disabled = empty;
  order.replaceChildren(...(many ? [] : c.outs[0].map(i => { const t = el('li', {}, copy(i), el('b', { textContent: i + 1 })); t.onclick = () => show(i); return t; })));
  order.hidden = many || empty;
  legend.replaceChildren(...(many && !empty ? c.outs.map((idx, k) => {
    const li = el('li', { title: `Show the first page of PDF ${c.cols[k] + 1}` }, el('i', { style: `background:${colorOf(c.cols[k])}` }), el('b', { textContent: `PDF ${c.cols[k] + 1}` }), el('span', { textContent: `${idx.length > 1 ? 'pages' : 'page'} ${span(idx)}` }), el('small', { className: 'psize' }));
    li.onclick = () => { show(idx[0]); cards[idx[0]]?.li.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
    return li;
  }) : []));
  legend.hidden = !legend.children.length;
  if (empty) { sum.replaceChildren(c.mode === 'remove' ? 'That would remove every page. Untick some pages.' : c.mode === 'groups' ? `Tick pages for PDF ${active + 1}, or type them, like "1, 5".` : 'Tick at least one page.'); return; }
  const parts = c.outs.map(span).join('; ');
  const what = c.mode === 'each' ? `${plural(c.outs.length, 'PDF')}, one per page` : many ? `${plural(c.outs.length, 'PDF')}: pages ${parts.length > 90 ? `${parts.slice(0, 87)}...` : parts}` : `1 PDF, ${plural(c.outs[0].length, 'page')}${c.mode === 'keep' && c.picked.some((p, k) => k && p < c.picked[k - 1]) ? ', in the order you typed' : ''}`;
  sum.replaceChildren(el('strong', { textContent: `${what}.` }), ' ', el('span', {}, ...busy('Working out the size...')));
  timer = setTimeout(async () => {
    const blobs = [];
    for (const idx of c.outs) { blobs.push(await pagesToPdf(idx)); if (me !== version) return; }
    plan = { me, c, blobs };
    [...legend.querySelectorAll('.psize')].forEach((x, k) => { x.textContent = blobs[k] ? formatBytes(blobs[k].size) : ''; });
    const bytes = blobs.reduce((t, b) => t + b.size, 0);
    sum.replaceChildren(el('strong', { textContent: `${what}, ${formatBytes(bytes)}${blobs.length > 1 ? ' together' : ''} ` }), sizeChange(file.size, bytes));
  }, 400);
}
// A part's pages as short text: "4-6" when they run in order, else the list.
function span(idx) {
  const run = idx.every((p, k) => !k || p === idx[k - 1] + 1);
  return run ? (idx.length > 1 ? `${idx[0] + 1}-${idx.at(-1) + 1}` : `${idx[0] + 1}`) : idx.map(i => i + 1).join(', ');
}
// A copy of a page thumbnail for the result strip.
function copy(i) {
  const from = cards[i]?.thumb;
  if (!from?.width) return el('div', { className: 'ph' });
  const c = el('canvas', { width: from.width, height: from.height }); c.getContext('2d').drawImage(from, 0, 0); return c;
}

function show(i) { if (i !== focus) zoom.reset(); focus = i; cards.forEach((c, k) => c.li.classList.toggle('on', k === i)); view.hidden = false; showBig(); }
async function showBig() {
  if (!pdf) return;
  const me = ++drawing, i = focus, gone = cards[i]?.li.classList.contains('gone');
  bigInfo.textContent = `Page ${i + 1} of ${cards.length}${gone ? ', not in the result' : ''}`;
  const c = await pdf.getPage(i + 1).then(p => renderPdfPage(p, 72 * detail / p.getViewport({ scale: 1 }).width)).catch(() => null);
  if (!c || me !== drawing) return;
  big.width = c.width; big.height = c.height; big.getContext('2d').drawImage(c, 0, 0);
}

$('file').addEventListener('change', async () => {
  $('out').textContent = ''; $('info').textContent = ''; src = null; grid.textContent = ''; order.textContent = ''; sum.textContent = ''; cards = [];
  view.hidden = true; $('splitview').hidden = true; close(pdf); pdf = null;
  file = $('file').files[0]; if (!file) return;
  try { src = await loadPdf(file); $('info').textContent = `${src.getPageCount()} pages, ${formatBytes(file.size)}`; }
  catch (e) { $('info').textContent = e.message; return; }
  const mine = file;
  cards = src.getPages().map((_, i) => {
    const tick = el('input', { type: 'checkbox' }), label = el('label', { className: 'pgtick' }, tick, ' Keep');
    const thumb = el('canvas'), part = el('span', { className: 'part', hidden: true }), li = el('li', {}, el('button', { type: 'button', className: 'pg', ariaLabel: `Show page ${i + 1}` }, thumb, el('b', { textContent: i + 1 })), part, label);
    li.querySelector('.pg').onclick = () => show(i);
    tick.onchange = () => {
      if ($('mode').value === 'groups') {
        // Adds or takes this page out of the chosen PDF, keeping the order already typed.
        let idx = []; try { idx = groups[active].trim() ? parsePageRanges(groups[active], cards.length) : []; } catch { /* start fresh */ }
        idx = tick.checked ? (idx.includes(i) ? idx : [...idx, i].sort((a, b) => a - b)) : idx.filter(k => k !== i);
        groups[active] = pageRangeText(idx);
        const box = $('grouplist').children[active]?.querySelector('input'); if (box) box.value = groups[active];
        refresh(); return;
      }
      const now = cards.map((c, k) => c.tick.checked ? k : -1).filter(k => k >= 0);
      $('pages').value = now.length === cards.length ? '' : pageRangeText(now);
      refresh();
    };
    return { li, tick, label, thumb, part };
  });
  grid.replaceChildren(...cards.map(c => c.li));
  $('splitview').hidden = false;
  refresh();
  pdf = await openPdfJs(file).catch(() => null);
  if (!pdf || file !== mine) return;
  show(0);
  // Thumbnails draw one by one; the result strip catches up once they are in.
  for (let i = 0; i < cards.length && i < 500; i++) {
    const c = await pdf.getPage(i + 1).then(p => renderPdfPage(p, 72 * 150 / p.getViewport({ scale: 1 }).width)).catch(() => null);
    if (file !== mine) return;
    if (c) { cards[i].thumb.width = c.width; cards[i].thumb.height = c.height; cards[i].thumb.getContext('2d').drawImage(c, 0, 0); }
    if (i % 10 === 9 || i === cards.length - 1) refresh();
  }
});
// The choices as buttons you can see at once; the menu behind them keeps the choice on refresh.
const CHOICES = [
  ['each', 'Split all', 'Every page its own PDF'],
  ['every', 'Batches', 'Every 2, 3, 10... pages'],
  ['groups', 'My own groups', 'Like pages 1 and 5 together'],
  ['keep', 'Keep some pages', 'Into one PDF'],
  ['remove', 'Remove some pages', 'Keep the rest in one PDF'],
];
const chips = CHOICES.map(([value, title, sub]) => {
  const b = el('button', { type: 'button', className: 'modechip' }, el('b', { textContent: title }), el('small', { textContent: sub }));
  b.onclick = () => { $('mode').value = value; $('mode').dispatchEvent(new Event('change', { bubbles: true })); };
  b.dataset.value = value;
  return b;
});
$('modechips').replaceChildren(...chips);
const syncChips = () => chips.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.value === $('mode').value)));
syncChips();
$('mode').addEventListener('change', () => { syncChips(); refresh(); });
$('every').addEventListener('change', refresh);
$('every').addEventListener('input', () => { clearTimeout(refresh.t); refresh.t = setTimeout(refresh, 300); });
$('pages').addEventListener('input', () => { clearTimeout(refresh.t); refresh.t = setTimeout(refresh, 300); });

$('go').addEventListener('click', async () => {
  const out = $('out'); out.textContent = '';
  if (!src) return;
  try {
    const c = current(), base = file.name.replace(/\.pdf$/i, '');
    const blobs = plan?.me === version ? plan.blobs : await Promise.all(c.outs.map(pagesToPdf));
    c.outs.forEach((idx, k) => {
      const name = c.mode === 'each' ? `${base}-page${idx[0] + 1}.pdf`
        : c.mode === 'groups' ? `${base}-pdf${c.cols[k] + 1}.pdf`
        : c.outs.length > 1 ? `${base}-pages${span(idx).replace(/, /g, '_')}.pdf`
        : `${base}-${c.mode === 'keep' ? 'extract' : 'trimmed'}.pdf`;
      const li = el('li'); out.append(li);
      if (c.outs.length > 1 || c.mode === 'groups') li.style.borderLeft = `5px solid ${colorOf(c.cols[k])}`; // the same color as its part in the preview
      const list = c.mode === 'keep' || c.mode === 'groups' ? idx.map(i => i + 1).join(', ') : pageRangeText(idx);
      resultItem(li, blobs[k], name, `${plural(idx.length, 'page')}${c.mode === 'each' ? '' : ` (page${idx.length > 1 ? 's' : ''} ${list.length > 60 ? `${list.slice(0, 57)}...` : list})`}, ${formatBytes(blobs[k].size)}`);
    });
    addDownloadAll(out, `${base}-pages.zip`);
  } catch (e) { out.textContent = e.message; }
});
