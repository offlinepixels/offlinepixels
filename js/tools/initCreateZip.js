// Wires the create-zip page: files and whole folders go in (picked or dropped, folder paths kept), the list shows what the ZIP will hold by folder, the real ZIP size is worked out in the background, and Create ZIP shows progress with Stop.
import { zipFiles, PACKED } from '../lib/zipFiles.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';
import { sizeChange } from '../lib/sizeChange.js';
import { keepForTab } from '../lib/keepForTab.js';
import { addZoom } from '../lib/addZoom.js';
import { openPdfJs } from '../lib/openPdfJs.js';
import { renderPdfPage } from '../lib/renderPdfPage.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const busy = text => [el('span', { className: 'spin', ariaHidden: 'true' }), text];
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const SHOW = 400; // rows drawn at most; the rest are counted
const PICTURE = /\.(jpe?g|png|webp|gif|avif|svg|bmp|ico)$/i, TEXT = /\.(txt|csv|tsv|json|md|xml|html?|css|js|log|ya?ml|ini|srt)$/i, PDF = /\.pdf$/i;
// One picture address per file, made when first shown and let go when the file leaves the list.
const urls = new Map(), urlFor = f => { if (!urls.has(f)) urls.set(f, URL.createObjectURL(f)); return urls.get(f); };
const bigImg = $('bigimg'), zoom = addZoom(bigImg);
let showing = null, drawingBig = 0;
// entries: what goes in the ZIP, each a file and its path inside the ZIP (folders included).
let entries = [], version = 0, timer, made = null, job = null;
// Folder paths are kept for this tab, so files brought back after a reload land in the same folders.
const PKEY = 'create-zip:paths', fkey = f => `${f.name}|${f.size}|${f.lastModified}`;
const savePaths = () => { try { sessionStorage.setItem(PKEY, JSON.stringify(Object.fromEntries(entries.map(e => [fkey(e.file), e.path])))); } catch { /* storage full or off */ } };
const pathFor = f => { try { return JSON.parse(sessionStorage.getItem(PKEY) || '{}')[fkey(f)]; } catch { return null; } };

function add(list) {
  for (const { file, path } of list) entries.push({ file, path: (path || pathFor(file) || file.name).replace(/^\/+/, '') });
  changed();
}
function changed() {
  const now = new Set(entries.map(e => e.file));
  for (const [f, u] of urls) if (!now.has(f)) { URL.revokeObjectURL(u); urls.delete(f); }
  if (showing && !now.has(showing.file)) closeBig();
  savePaths(); keepForTab('page', entries.map(e => e.file)).catch(() => {});
  made = null; $('out').textContent = '';
  draw(); estimate();
}

// The list, sorted by path and grouped under folder headings, each with a Remove button.
function draw() {
  const list = $('ziplist'); list.textContent = '';
  $('go').disabled = !entries.length; $('clear').hidden = !entries.length; $('zipview').hidden = !entries.length;
  // Sorted by folder, then name, so a folder's own files come before its subfolders.
  const split = p => { const k = p.lastIndexOf('/'); return [k < 0 ? '' : p.slice(0, k), p.slice(k + 1)]; }, cmp = (x, y) => x.localeCompare(y, undefined, { numeric: true });
  const sorted = entries.map((e, i) => ({ ...e, i })).sort((a, b) => { const [da, na] = split(a.path), [db, nb] = split(b.path); return cmp(da, db) || cmp(na, nb); });
  let folder = null, shown = 0;
  for (const e of sorted) {
    if (shown >= SHOW) break;
    const cut = e.path.lastIndexOf('/'), dir = cut < 0 ? '' : e.path.slice(0, cut), name = e.path.slice(cut + 1);
    if (dir !== folder) {
      folder = dir;
      if (dir) {
        const inDir = entries.filter(x => x.path.startsWith(dir + '/')), size = inDir.reduce((s, x) => s + x.file.size, 0);
        const rm = el('button', { type: 'button', textContent: 'Remove folder' });
        rm.onclick = () => { entries = entries.filter(x => !x.path.startsWith(dir + '/')); changed(); };
        list.append(el('li', { className: 'zdir' }, el('b', { textContent: `${dir}/` }), el('small', { textContent: `${plural(inDir.length, 'file')}, ${formatBytes(size)}` }), rm));
      }
    }
    const packed = PACKED.test(name);
    const rm = el('button', { type: 'button', textContent: 'Remove', ariaLabel: `Remove ${name}` });
    rm.onclick = () => { entries.splice(e.i, 1); changed(); };
    // Pictures show as thumbnails, loaded as they scroll into view; other files show their kind.
    const thumb = PICTURE.test(name) ? el('img', { className: 'mini', alt: '', loading: 'lazy', decoding: 'async', src: urlFor(e.file) }) : el('span', { className: 'mini badge', textContent: (name.includes('.') ? name.split('.').pop() : 'file').slice(0, 4).toUpperCase() });
    thumb.onerror = () => thumb.replaceWith(el('span', { className: 'mini badge', textContent: name.split('.').pop().slice(0, 4).toUpperCase() }));
    const open = el('button', { type: 'button', className: 'zopen', ariaLabel: `Preview ${name}` }, thumb, el('span', { className: 'finfo' }, el('b', { textContent: name }), el('small', { textContent: `${formatBytes(e.file.size)}${packed ? ', already compressed, stored as is' : ''}` })));
    open.onclick = () => showBig(e);
    const li = el('li', { className: dir ? 'zfile indent' : 'zfile' }, open, rm); li.dataset.path = e.path;
    li.classList.toggle('on', showing?.file === e.file);
    list.append(li);
    shown++;
  }
  if (entries.length > shown) list.append(el('li', { className: 'zmore', textContent: `And ${plural(entries.length - shown, 'more file')}.` }));
}

// The large view: pictures with zoom, the first page of a PDF, or the start of a text file.
async function showBig(e) {
  const me = ++drawingBig, box = $('zipbig'), name = e.path.split('/').pop();
  showing = e; box.hidden = false; zoom.reset();
  for (const li of $('ziplist').querySelectorAll('.zfile')) li.classList.toggle('on', li.dataset.path === e.path);
  $('bigname').textContent = `${e.path}, ${formatBytes(e.file.size)}`;
  const kind = PICTURE.test(name) ? 'img' : PDF.test(name) ? 'pdf' : TEXT.test(name) ? 'text' : 'none';
  bigImg.closest('.zoombox').hidden = kind !== 'img'; $('bigpdf').hidden = kind !== 'pdf'; $('bigtext').hidden = kind !== 'text'; $('bignone').hidden = kind !== 'none';
  if (kind === 'img') bigImg.src = urlFor(e.file);
  if (kind === 'text') { const t = await e.file.slice(0, 4000).text(); if (me === drawingBig) $('bigtext').textContent = t + (e.file.size > 4000 ? '\n...' : ''); }
  if (kind === 'pdf') {
    const c = $('bigpdf'); c.width = c.width; // clears the last page
    const pdf = await openPdfJs(e.file).catch(() => null), page = await pdf?.getPage(1).catch(() => null);
    if (page && me === drawingBig) { const r = await renderPdfPage(page, 72 * 900 / page.getViewport({ scale: 1 }).width); if (me === drawingBig) { c.width = r.width; c.height = r.height; c.getContext('2d').drawImage(r, 0, 0); } }
    try { Promise.resolve(pdf?.destroy()).catch(() => {}); } catch { /* closed */ }
  }
  if (kind === 'none') $('bignone').textContent = 'No preview for this kind of file. It goes into the ZIP as it is.';
  box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
function closeBig() { showing = null; ++drawingBig; $('zipbig').hidden = true; for (const li of $('ziplist').querySelectorAll('.zfile.on')) li.classList.remove('on'); }
$('bigclose').addEventListener('click', closeBig);
// List or picture grid; the choice is kept for this tab.
const setLook = look => {
  $('ziplist').classList.toggle('zgrid', look === 'grid');
  for (const b of document.querySelectorAll('#ziplook button')) b.setAttribute('aria-pressed', String(b.dataset.look === look));
  try { sessionStorage.setItem('create-zip:look', look); } catch { /* storage off */ }
};
for (const b of document.querySelectorAll('#ziplook button')) b.addEventListener('click', () => setLook(b.dataset.look));
setLook(sessionStorage.getItem('create-zip:look') || 'list');

// Makes the real ZIP quietly after each change (for sets up to 300 MB), so its size shows before pressing Create, and Create is instant.
function estimate() {
  const me = ++version; clearTimeout(timer); job?.stop(); job = null;
  const sum = $('zipsum'), total = entries.reduce((s, e) => s + e.file.size, 0);
  if (!entries.length) { sum.textContent = ''; return; }
  const dirs = new Set(entries.map(e => e.path.split('/').slice(0, -1).join('/')).filter(Boolean)).size;
  const packed = entries.filter(e => PACKED.test(e.path)), packedSize = packed.reduce((s, e) => s + e.file.size, 0);
  const head = el('strong', { textContent: `${plural(entries.length, 'file')}${dirs ? ` in ${plural(dirs, 'folder')}` : ''}, ${formatBytes(total)}.` });
  // Says plainly when most of the set is photos or video, so a ZIP about the same size is no surprise.
  const why = packedSize > total / 2 ? el('span', { className: 'mergehint' }, `${formatBytes(packedSize)} of it is photos, video, audio, or other files that are already compressed. A ZIP keeps those as they are, so it will be about the same size. To make photos smaller, use `, el('a', { href: '/compress-image/', textContent: 'Compress image' }), ' first.') : '';
  if (total > 300 * 1024 * 1024) { sum.replaceChildren(head, ' The ZIP size shows after you press Create ZIP.', why); return; }
  sum.replaceChildren(head, ' ', el('span', {}, ...busy('Working out the ZIP size...')), why);
  timer = setTimeout(async () => {
    const level = +$('level').value, j = zipFiles(entries, level); job = j;
    try {
      const blob = await j.done; if (me !== version) return;
      made = { blob, level };
      sum.replaceChildren(head, ' ', el('span', { textContent: `ZIP: ${formatBytes(blob.size)} ` }), sizeChange(total, blob.size), why);
    } catch { /* replaced by a newer change */ }
  }, 700);
}

// Reads folders dropped on the page, keeping each file's path inside the folder.
async function readEntry(entry, base = '') {
  if (entry.isFile) return [await new Promise((ok, no) => entry.file(f => ok({ file: f, path: base + f.name }), no))];
  const reader = entry.createReader(), out = [];
  for (;;) {
    const batch = await new Promise((ok, no) => reader.readEntries(ok, no));
    if (!batch.length) break;
    for (const e of batch) out.push(...await readEntry(e, `${base}${entry.name}/`));
  }
  return out;
}

$('files').addEventListener('change', () => { add([...$('files').files].map(file => ({ file }))); $('files').value = ''; });
$('folder').addEventListener('change', () => { add([...$('folder').files].map(file => ({ file, path: file.webkitRelativePath }))); $('folder').value = ''; });
// A dropped folder would reach the file box as one empty item, so drops are read here, folders and all.
document.querySelector('.zipdrop').addEventListener('drop', async e => {
  const items = [...(e.dataTransfer?.items || [])].map(i => i.webkitGetAsEntry?.()).filter(Boolean);
  if (!items.some(i => i.isDirectory)) return;
  e.preventDefault(); e.stopPropagation();
  const got = []; for (const i of items) got.push(...await readEntry(i));
  add(got);
}, true);
$('clear').addEventListener('click', () => { entries = []; changed(); });
$('level').addEventListener('change', () => { made = null; estimate(); });

$('stop').addEventListener('click', () => job?.stop());
$('go').addEventListener('click', async () => {
  const out = $('out'), prog = $('progress'), bar = $('bar'), level = +$('level').value;
  out.textContent = '';
  if (!entries.length) return;
  let blob = made?.level === level ? made.blob : null;
  if (!blob) {
    ++version; clearTimeout(timer); job?.stop();
    const total = entries.reduce((s, e) => s + e.file.size, 0);
    let bytes = 0;
    prog.hidden = false; bar.max = 1; bar.value = 0; $('go').disabled = true;
    prog.querySelector('span').textContent = `0 of ${plural(entries.length, 'file')}`;
    job = zipFiles(entries, level, (k, size) => { bytes += size; bar.value = total ? bytes / total : k / entries.length; prog.querySelector('span').textContent = `${k} of ${plural(entries.length, 'file')}`; });
    try { blob = await job.done; made = { blob, level }; }
    catch (e) { out.textContent = e.message === 'Stopped' ? 'Stopped. Nothing was made.' : e.message; return; }
    finally { prog.hidden = true; $('go').disabled = false; job = null; }
  }
  const total = entries.reduce((s, e) => s + e.file.size, 0), li = el('li'); out.append(li);
  resultItem(li, blob, 'archive.zip', `${plural(entries.length, 'file')}, ${formatBytes(total)} to ${formatBytes(blob.size)}`, { from: total });
});
