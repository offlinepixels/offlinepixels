// Wires the rotate-pdf page: every page shows as a thumbnail that turns and flips as you choose. The Rotate and Pages fields turn many pages at once, buttons turn or flip every page, and each page has its own turn and flip buttons. The tapped page shows large, turned, with zoom.
import { degrees } from '../vendor/pdf-lib.esm.min.js';
import { loadPdf } from '../lib/loadPdf.js';
import { parsePageRanges } from '../lib/parsePageRanges.js';
import { pdfToBlob } from '../lib/pdfToBlob.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';
import { openPdfJs } from '../lib/openPdfJs.js';
import { renderPdfPage } from '../lib/renderPdfPage.js';
import { addZoom } from '../lib/addZoom.js';
import { flipPdfPage } from '../lib/flipPdfPage.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const close = pdf => { try { Promise.resolve(pdf?.destroy()).catch(() => {}); } catch { /* closed */ } };
const ICON = { left: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 3v6h6"/></svg>', flipH: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v18" stroke-dasharray="2 2"/><path d="M9 6 3 18h6z"/><path d="M15 6l6 12h-6z" fill="currentColor"/></svg>', flipV: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M3 12h18" stroke-dasharray="2 2"/><path d="M6 9 18 3v6z"/><path d="M6 15l12 6v-6z" fill="currentColor"/></svg>', right: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 3v6h-6"/></svg>' };
const said = t => ({ 90: '90° right', 180: 'upside down', 270: '90° left' })[t] || '';
let file, pdf, cards = [], extra = [], fh = [], fv = [], focus = 0, detail = 900, drawing = 0;
// The page button turns are kept for this tab, tied to this exact file, so a refresh keeps them and another PDF starts fresh.
const KEY = 'rotate-pdf:turns', fileKey = f => `${f.name}|${f.size}|${f.lastModified}`;
const saveTurns = () => { try { sessionStorage.setItem(KEY, JSON.stringify({ file: fileKey(file), extra, fh, fv })); } catch { /* storage full or off */ } };
const savedTurns = (f, n) => { try { const v = JSON.parse(sessionStorage.getItem(KEY)); return v?.file === fileKey(f) && v.extra.length === n ? v : null; } catch { return null; } };
// What a page will look like, in words: "90° right, flipped left-right".
const describe = (t, h, v) => [said(t), h && 'flipped left-right', v && 'flipped top-bottom'].filter(Boolean).join(', ');

const grid = $('pagegrid'), view = $('pageview'), big = view.querySelector('canvas'), bigInfo = view.querySelector('p'), sum = $('rotsum');
const zoom = addZoom(big, { onDetail: z => { const d = Math.min(3000, Math.round(900 * z)); if (d !== detail) { detail = d; showBig(); } } });

// How far each page turns: the Rotate field on the picked pages (blank means all), plus that page's own turns.
function turns() {
  const n = cards.length, text = $('pages').value.trim();
  const picked = new Set(text ? parsePageRanges(text, n) : [...Array(n).keys()]), deg = +$('deg').value;
  return cards.map((_, i) => ((picked.has(i) ? deg : 0) + extra[i] + 360) % 360);
}
function refresh() {
  if (!cards.length) return;
  $('out').textContent = '';
  let t;
  try { t = turns(); $('pages').setCustomValidity(''); }
  catch (e) { $('pages').setCustomValidity(e.message); sum.textContent = e.message; $('go').disabled = true; return; }
  cards.forEach((c, i) => {
    // The thumbnail turns in place; sideways pages shrink a little so they stay inside their box.
    // Flips are as seen on screen, so they come first in the CSS list (applied after the turn).
    c.thumb.style.transform = `scale(${fh[i] ? -1 : 1}, ${fv[i] ? -1 : 1}) rotate(${t[i]}deg)${t[i] % 180 ? ' scale(.78)' : ''}`;
    const words = describe(t[i], fh[i], fv[i]);
    c.badge.textContent = words; c.badge.hidden = !words;
    c.li.classList.toggle('turned', !!words);
  });
  const n = t.filter((d, i) => d || fh[i] || fv[i]).length;
  $('go').disabled = !n;
  sum.replaceChildren(n ? el('strong', { textContent: `${n} of ${plural(cards.length, 'page')} will change.` }) : 'No page is changed yet. Use the buttons above the pages for all of them, or the buttons under each page.');
  showBig();
}

function show(i) { if (i !== focus) zoom.reset(); focus = i; cards.forEach((c, k) => c.li.classList.toggle('on', k === i)); view.hidden = false; showBig(); }
async function showBig() {
  if (!pdf) return;
  const me = ++drawing, i = focus;
  let t = 0; try { t = turns()[i]; } catch { /* the Pages box has a typo */ }
  const words = describe(t, fh[i], fv[i]);
  bigInfo.textContent = `Page ${i + 1} of ${cards.length}${words ? `, ${words}` : ''}`;
  // pdf.js draws the page already turned, so the large view is exactly what the new PDF will show.
  const c = await pdf.getPage(i + 1).then(p => { const vp = p.getViewport({ scale: 1, rotation: (p.rotate + t) % 360 }); const k = detail / vp.width; const v = p.getViewport({ scale: k, rotation: (p.rotate + t) % 360 }); const cv = el('canvas', { width: Math.floor(v.width), height: Math.floor(v.height) }); return p.render({ canvasContext: cv.getContext('2d'), viewport: v }).promise.then(() => cv); }).catch(() => null);
  if (!c || me !== drawing) return;
  big.width = c.width; big.height = c.height;
  const ctx = big.getContext('2d'); ctx.setTransform(fh[i] ? -1 : 1, 0, 0, fv[i] ? -1 : 1, fh[i] ? c.width : 0, fv[i] ? c.height : 0); ctx.drawImage(c, 0, 0); ctx.setTransform(1, 0, 0, 1, 0, 0);
}

$('file').addEventListener('change', async () => {
  $('out').textContent = ''; grid.textContent = ''; sum.textContent = ''; cards = []; extra = [];
  view.hidden = true; $('rotview').hidden = true; $('info').textContent = ''; close(pdf); pdf = null;
  file = $('file').files[0]; if (!file) return;
  const mine = file;
  let n;
  try { n = (await loadPdf(file)).getPageCount(); } catch (e) { sum.textContent = e.message; $('rotview').hidden = false; return; }
  if (file !== mine) return;
  $('info').textContent = `${n} page${n === 1 ? '' : 's'}, ${formatBytes(file.size)}`;
  const kept = savedTurns(file, n);
  extra = kept?.extra || Array(n).fill(0); fh = kept?.fh || Array(n).fill(false); fv = kept?.fv || Array(n).fill(false);
  cards = [...Array(n).keys()].map(i => {
    const thumb = el('canvas'), badge = el('span', { className: 'part', hidden: true });
    const left = el('button', { type: 'button', className: 'turnbtn', title: 'Turn this page left', ariaLabel: `Turn page ${i + 1} left`, innerHTML: ICON.left });
    const right = el('button', { type: 'button', className: 'turnbtn', title: 'Turn this page right', ariaLabel: `Turn page ${i + 1} right`, innerHTML: ICON.right });
    const flipH = el('button', { type: 'button', className: 'turnbtn', title: 'Flip this page left to right', ariaLabel: `Flip page ${i + 1} left to right`, innerHTML: ICON.flipH });
    const flipV = el('button', { type: 'button', className: 'turnbtn', title: 'Flip this page top to bottom', ariaLabel: `Flip page ${i + 1} top to bottom`, innerHTML: ICON.flipV });
    const act = fn => () => { fn(); saveTurns(); refresh(); show(i); };
    left.onclick = act(() => { extra[i] = (extra[i] + 270) % 360; });
    right.onclick = act(() => { extra[i] = (extra[i] + 90) % 360; });
    flipH.onclick = act(() => { fh[i] = !fh[i]; });
    flipV.onclick = act(() => { fv[i] = !fv[i]; });
    const li = el('li', {}, el('button', { type: 'button', className: 'pg', ariaLabel: `Show page ${i + 1}` }, el('span', { className: 'turnbox' }, thumb), el('b', { textContent: i + 1 })), badge, el('span', { className: 'turnrow' }, left, right, flipH, flipV));
    li.querySelector('.pg').onclick = () => show(i);
    return { li, thumb, badge };
  });
  grid.replaceChildren(...cards.map(c => c.li));
  $('rotview').hidden = false;
  pdf = await openPdfJs(file).catch(() => null);
  if (!pdf || file !== mine) return;
  refresh(); show(0);
  for (let i = 0; i < n && i < 500; i++) {
    const c = await pdf.getPage(i + 1).then(p => renderPdfPage(p, 72 * 150 / p.getViewport({ scale: 1 }).width)).catch(() => null);
    if (file !== mine) return;
    if (c) { cards[i].thumb.width = c.width; cards[i].thumb.height = c.height; cards[i].thumb.getContext('2d').drawImage(c, 0, 0); }
  }
});
$('deg').addEventListener('change', refresh);
$('pages').addEventListener('input', () => { clearTimeout(refresh.t); refresh.t = setTimeout(refresh, 300); });
// Buttons for every page at once; they add to each page's own turns and flips.
const all = fn => () => { if (!cards.length) return; cards.forEach((_, i) => fn(i)); saveTurns(); refresh(); };
$('allleft').addEventListener('click', all(i => { extra[i] = (extra[i] + 270) % 360; }));
$('allright').addEventListener('click', all(i => { extra[i] = (extra[i] + 90) % 360; }));
$('allfliph').addEventListener('click', all(i => { fh[i] = !fh[i]; }));
$('allflipv').addEventListener('click', all(i => { fv[i] = !fv[i]; }));
$('reset').addEventListener('click', all(i => { extra[i] = 0; fh[i] = false; fv[i] = false; $('deg').value = '0'; $('pages').value = ''; }));

$('go').addEventListener('click', async () => {
  const out = $('out'); out.textContent = '';
  if (!file) return;
  try {
    const doc = await loadPdf(file), t = turns();
    t.forEach((d, i) => {
      const p = doc.getPage(i), r = (p.getRotation().angle + d) % 360;
      if (d) p.setRotation(degrees(r));
      // A flip as seen on screen: on a page shown sideways, left-right is the page's own top-bottom.
      const side = r % 180 === 90;
      flipPdfPage(doc, p, side ? fv[i] : fh[i], side ? fh[i] : fv[i]);
    });
    const blob = await pdfToBlob(doc), li = el('li'); out.append(li);
    resultItem(li, blob, file.name.replace(/\.pdf$/i, '') + '-rotated.pdf', `${t.filter((d, i) => d || fh[i] || fv[i]).length} of ${plural(t.length, 'page')} changed, ${formatBytes(blob.size)}`, { from: file.size });
  } catch (e) { out.textContent = e.message; }
});
