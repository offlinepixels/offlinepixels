// Wires the file-info page: one card per file with a preview, its real type read from its first bytes, a plain verdict on whether the name's extension fits, a copy with the right extension when it does not, buttons that open the file in a tool that can use it, and the details (dates, sizes, signature bytes) behind a fold.
import { detectFileType } from '../lib/detectFileType.js';
import { formatBytes } from '../lib/formatBytes.js';
import { toHex } from '../lib/toHex.js';
import { downloadLink } from '../lib/downloadLink.js';
import { stashFiles } from '../lib/stashFiles.js';
import { openPdfJs } from '../lib/openPdfJs.js';
import { renderPdfPage } from '../lib/renderPdfPage.js';
import { addFilePreview, PICTURE } from '../lib/addFilePreview.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
// Tools on this site that take each kind, best first.
const TOOLS = {
  heic: [['HEIC to JPG', '/heic-to-jpg/'], ['Compress image', '/compress-image/'], ['Convert image', '/convert-image/']],
  avif: [['AVIF to JPG', '/avif-to-jpg/'], ['Convert image', '/convert-image/']],
  jpg: [['Compress image', '/compress-image/'], ['Resize image', '/resize-image/'], ['JPG to PNG', '/jpg-to-png/']],
  png: [['Compress image', '/compress-image/'], ['PNG to JPG', '/png-to-jpg/'], ['PNG to SVG', '/png-to-svg/']],
  webp: [['WebP to JPG', '/webp-to-jpg/'], ['WebP to PNG', '/webp-to-png/'], ['Compress image', '/compress-image/']],
  svg: [['SVG to PNG', '/svg-to-png/']],
  gif: [['Convert image', '/convert-image/']], tif: [['Convert image', '/convert-image/']], bmp: [['Convert image', '/convert-image/']],
  pdf: [['PDF to images', '/pdf-to-images/'], ['Merge PDF', '/merge-pdf/'], ['Split PDF', '/split-pdf/']],
  zip: [['Extract ZIP', '/extract-zip/']],
};
const SHOWABLE = /^(png|jpg|gif|webp|avif|bmp|ico|svg)$/;
const ext = name => (name.match(/\.([^.]+)$/) || [])[1]?.toLowerCase() || '';
let counts = { ok: 0, bad: 0, unknown: 0 };

// A small picture of the file: images as they are, the first page of a PDF, or the kind in letters.
async function thumbFor(file, kind) {
  if (SHOWABLE.test(kind) || (kind === 'heic' && PICTURE.test(file.name))) {
    const img = el('img', { className: 'fthumb', alt: '', src: URL.createObjectURL(file.type ? file : new Blob([file], { type: kind === 'svg' ? 'image/svg+xml' : `image/${kind === 'jpg' ? 'jpeg' : kind}` })) });
    return new Promise(ok => { img.onload = () => ok(img); img.onerror = () => ok(badge(kind)); });
  }
  if (kind === 'pdf') {
    const pdf = await openPdfJs(file).catch(() => null), page = await pdf?.getPage(1).catch(() => null);
    if (page) { const c = await renderPdfPage(page, 72 * 160 / page.getViewport({ scale: 1 }).width); c.className = 'fthumb'; const n = pdf.numPages; try { Promise.resolve(pdf.destroy()).catch(() => {}); } catch { /* closed */ } c.dataset.pages = n; return c; }
  }
  return badge(kind);
}
const badge = kind => el('span', { className: 'fthumb badge', textContent: (kind || '?').slice(0, 4).toUpperCase() });

// Facts that need the whole file: picture size, PDF pages, sound or video length.
async function measure(file, t, kind, thumb) {
  if (thumb.tagName === 'IMG') return `${thumb.naturalWidth} x ${thumb.naturalHeight} pixels`;
  if (thumb.dataset?.pages) return plural(+thumb.dataset.pages, 'page');
  if (/audio|video/i.test(t?.name || '')) {
    const m = el(/video/i.test(t.name) ? 'video' : 'audio', { preload: 'metadata', src: URL.createObjectURL(file) });
    return new Promise(ok => {
      m.onloadedmetadata = () => { const s = Math.round(m.duration); ok(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} long${m.videoWidth ? `, ${m.videoWidth} x ${m.videoHeight}` : ''}`); };
      m.onerror = () => ok('');
      setTimeout(() => ok(''), 3000);
    });
  }
  return '';
}

async function card(file) {
  const head = new Uint8Array(await file.slice(0, 1024).arrayBuffer());
  const t = detectFileType(head), e = ext(file.name), list = t?.exts ? t.exts.split(' ') : [], kind = list[0] || e;
  const verdict = !t ? 'unknown' : !list.length ? 'free' : list.includes(e) ? 'ok' : 'bad';
  counts[verdict === 'free' ? 'ok' : verdict]++;
  const thumb = await thumbFor(file, kind);
  const facts = await measure(file, t, kind, thumb);
  const real = t?.name || 'unknown';
  const said = {
    ok: `Yes, the name fits. Real type: ${real}.`,
    free: `Real type: ${real}. Any text extension fits it.`,
    bad: e ? `No. It is named ".${e}", but its real type is ${real}.` : `It has no extension. Its real type is ${real}.`,
    unknown: 'Unknown kind. Its first bytes do not match any type this tool knows.',
  }[verdict];
  const chip = el('span', { className: `verdict ${verdict}`, textContent: { ok: 'Name fits', free: 'Name fits', bad: 'Wrong extension', unknown: 'Unknown type' }[verdict] });
  const acts = el('div', { className: 'facts' });
  // A copy named with the right extension, for files that were renamed or saved with the wrong one.
  if (verdict === 'bad') {
    const fixed = `${file.name.replace(/\.[^.]*$/, '') || 'file'}.${list[0]}`, a = downloadLink(file, fixed);
    a.textContent = `Download as .${list[0]}`; a.className = 'dl small'; a.title = fixed;
    acts.append(a);
  }
  for (const [label, href] of (TOOLS[kind] || [])) {
    const b = el('button', { type: 'button', className: 'opentool', textContent: `Open in ${label}` });
    b.onclick = async () => { b.disabled = true; await Promise.race([stashFiles([file]).catch(() => {}), new Promise(r => setTimeout(r, 1500))]); location.href = href; };
    acts.append(b);
  }
  const rows = [
    ['Real type', t ? t.name : 'Unknown'], ['Usual extensions', list.length ? list.map(x => `.${x}`).join(', ') : 'any'],
    ['Size', `${formatBytes(file.size)} (${file.size.toLocaleString()} bytes)`], ['Name says', file.type || 'nothing the browser knows'],
    ['Last changed', new Date(file.lastModified).toLocaleString()],
  ];
  if (facts) rows.splice(2, 0, [/page/.test(facts) ? 'Pages' : /long/.test(facts) ? 'Length' : 'Picture size', facts]);
  const table = el('table', { className: 'facttable' });
  for (const [k, v] of rows) { const tr = table.insertRow(); tr.insertCell().textContent = k; tr.insertCell().textContent = v; }
  // The first bytes, in hex and as letters, the way file experts read a signature.
  const bytes = head.slice(0, 64), hex = [];
  for (let i = 0; i < bytes.length; i += 16) { const row = bytes.slice(i, i + 16); hex.push(`${i.toString(16).padStart(4, '0')}  ${toHex(row, ' ').padEnd(47)}  ${String.fromCharCode(...row).replace(/[^\x20-\x7e]/g, '.')}`); }
  const fold = el('details', { className: 'sidefold factfold' },
    el('summary', {}, el('span', { className: 'foldtitle' }, el('b', { textContent: 'Details' }), el('span', { textContent: 'Size, dates, and the first bytes' })), el('span', { className: 'foldact', ariaHidden: 'true' })),
    table, el('p', { className: 'hexcap', textContent: 'First 64 bytes (the signature is at the start):' }), el('pre', { className: 'hexview', textContent: hex.join('\n') }));
  const open = el('button', { type: 'button', className: 'thumbbtn', ariaLabel: `Preview ${file.name}` }, thumb);
  open.onclick = () => preview.show(file);
  return el('li', { className: `fcard ${verdict}` }, open,
    el('div', { className: 'fbody' }, el('b', { className: 'fname', textContent: file.name }), el('div', { className: 'fline' }, chip, el('span', { textContent: [t?.name || 'Unknown', facts, formatBytes(file.size)].filter(Boolean).join(', ') })), el('p', { className: 'fsay', textContent: said }), acts, fold));
}

const preview = addFilePreview($('out'));
$('files').addEventListener('change', async () => {
  const out = $('out'), files = [...$('files').files]; out.textContent = ''; preview.close();
  counts = { ok: 0, bad: 0, unknown: 0 };
  $('infosum').textContent = files.length ? `Checking ${plural(files.length, 'file')}...` : '';
  for (const f of files) out.append(await card(f));
  if (!files.length) return;
  const parts = [counts.ok && `${counts.ok} with the right extension`, counts.bad && `${counts.bad} with the wrong one`, counts.unknown && `${counts.unknown} of unknown kind`].filter(Boolean);
  $('infosum').replaceChildren(el('strong', { textContent: `${plural(files.length, 'file')}: ` }), parts.join(', ') + '.');
  $('badonly').hidden = !counts.bad || files.length < 2;
});
$('badonly').querySelector('input').addEventListener('change', e => $('out').classList.toggle('badonly', e.target.checked));
