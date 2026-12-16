// Builds a large preview box for any file: pictures with zoom, the first page of a PDF, or the first lines of a text file, so people can see a file before they pack or unpack it.
import { addZoom } from './addZoom.js';
import { openPdfJs } from './openPdfJs.js';
import { renderPdfPage } from './renderPdfPage.js';
import { formatBytes } from './formatBytes.js';

export const PICTURE = /\.(jpe?g|png|webp|gif|avif|svg|bmp|ico)$/i;
const TEXT = /\.(txt|csv|tsv|json|md|xml|html?|css|js|log|ya?ml|ini|srt)$/i, PDF = /\.pdf$/i;
const TYPES = { svg: 'image/svg+xml', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif', bmp: 'image/bmp', ico: 'image/x-icon', pdf: 'application/pdf' };
// A type from the name, for files that come without one (like files read out of a ZIP), so pictures such as SVG display.
export const typeFor = name => TYPES[name.split('.').pop().toLowerCase()] || '';

// place: the element the box goes before. onClose runs when the box is closed.
export function addFilePreview(place, onClose = () => {}) {
  const el = (tag, props = {}) => Object.assign(document.createElement(tag), props);
  const box = el('div', { className: 'mergeview zipbig', hidden: true });
  const name = el('span'), shut = el('button', { type: 'button', textContent: 'Close preview' });
  const head = el('div', { className: 'bighead' }); head.append(name, shut);
  const img = el('img', { className: 'big', alt: 'Preview of the file you tapped' });
  const pdf = el('canvas', { className: 'big', hidden: true }), text = el('pre', { className: 'bigtext', hidden: true }), none = el('p', { hidden: true });
  box.append(head, img, pdf, text, none);
  place.before(box);
  const zoom = addZoom(img);
  let url = null, turn = 0;
  const close = () => { turn++; box.hidden = true; onClose(); };
  shut.onclick = close;
  async function show(file, label = file.name) {
    const me = ++turn, kind = PICTURE.test(file.name) ? 'img' : PDF.test(file.name) ? 'pdf' : TEXT.test(file.name) ? 'text' : 'none';
    box.hidden = false; zoom.reset();
    name.textContent = `${label}, ${formatBytes(file.size)}`;
    img.closest('.zoombox').hidden = kind !== 'img'; pdf.hidden = kind !== 'pdf'; text.hidden = kind !== 'text'; none.hidden = kind !== 'none';
    if (url) URL.revokeObjectURL(url);
    url = kind === 'img' ? URL.createObjectURL(file.type ? file : new Blob([file], { type: typeFor(file.name) })) : null;
    if (url) img.src = url;
    if (kind === 'text') { const t = await file.slice(0, 4000).text(); if (me === turn) text.textContent = t + (file.size > 4000 ? '\n...' : ''); }
    if (kind === 'pdf') {
      pdf.width = 0;
      const doc = await openPdfJs(file).catch(() => null), page = await doc?.getPage(1).catch(() => null);
      if (page && me === turn) { const r = await renderPdfPage(page, 72 * 900 / page.getViewport({ scale: 1 }).width); if (me === turn) { pdf.width = r.width; pdf.height = r.height; pdf.getContext('2d').drawImage(r, 0, 0); } }
      try { Promise.resolve(doc?.destroy()).catch(() => {}); } catch { /* closed */ }
    }
    if (kind === 'none') none.textContent = 'No preview for this kind of file.';
    box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  return { show, close, box };
}
