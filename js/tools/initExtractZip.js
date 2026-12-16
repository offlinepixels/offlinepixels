// Wires the extract-zip page: the files inside a ZIP are listed by folder with thumbnails (or as a picture grid), any file shows large when tapped, and picked files download one by one, as a smaller ZIP, or straight into a folder on the device where the browser allows it.
import { unzipFile } from '../lib/unzipFile.js';
import { zipFiles } from '../lib/zipFiles.js';
import { saveToFolder } from '../lib/saveToFolder.js';
import { addFilePreview, PICTURE, typeFor } from '../lib/addFilePreview.js';
import { formatBytes } from '../lib/formatBytes.js';
import { downloadLink } from '../lib/downloadLink.js';
import { resultItem } from '../lib/resultItem.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const busy = text => [el('span', { className: 'spin', ariaHidden: 'true' }), text];
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const SHOW = 400; // rows drawn at most
// Files a Mac adds to ZIPs that nobody wants: hidden unless asked for.
const JUNK = /(^|\/)__MACOSX\/|(^|\/)\.DS_Store$|(^|\/)\._[^/]*$|(^|\/)Thumbs\.db$/i;
let zip = null, entries = [], picked = new Set(), showing = null, job = null, base = 'files';
const urls = new Map(), urlFor = f => { if (!urls.has(f)) urls.set(f, URL.createObjectURL(f)); return urls.get(f); };
const preview = addFilePreview($('ziplist'), () => { showing = null; mark(); });
const mark = () => { for (const li of $('ziplist').querySelectorAll('.zfile')) li.classList.toggle('on', li.dataset.path === showing); };

// The files that show: Mac system files only when asked for, and only those matching the Find box.
function visible() {
  const q = $('find').value.trim().toLowerCase(), junk = $('showjunk').checked;
  return entries.filter(e => (junk || !JUNK.test(e.path)) && (!q || e.path.toLowerCase().includes(q)));
}
const split = p => { const k = p.lastIndexOf('/'); return [k < 0 ? '' : p.slice(0, k), p.slice(k + 1)]; };
const cmp = (x, y) => x.localeCompare(y, undefined, { numeric: true });

function draw() {
  const list = $('ziplist'), vis = visible(); list.textContent = '';
  const sorted = [...vis].sort((a, b) => { const [da, na] = split(a.path), [db, nb] = split(b.path); return cmp(da, db) || cmp(na, nb); });
  let folder = null, shown = 0;
  for (const e of sorted) {
    if (shown >= SHOW) break;
    const [dir, name] = split(e.path);
    if (dir !== folder) {
      folder = dir;
      if (dir) {
        const inDir = vis.filter(x => x.path.startsWith(dir + '/')), size = inDir.reduce((s, x) => s + x.file.size, 0), on = inDir.filter(x => picked.has(x.path)).length;
        const tick = el('input', { type: 'checkbox', checked: on === inDir.length, indeterminate: on > 0 && on < inDir.length, ariaLabel: `Pick everything in ${dir}` });
        tick.onchange = () => { for (const x of inDir) tick.checked ? picked.add(x.path) : picked.delete(x.path); draw(); };
        const get = el('button', { type: 'button', textContent: 'Folder as ZIP' });
        // The folder comes out under its own name, without the folders above it.
        const top = dir.lastIndexOf('/') + 1;
        get.onclick = () => pack(inDir.map(x => ({ path: x.path.slice(top), file: x.file })), `${dir.slice(top) || 'folder'}.zip`);
        list.append(el('li', { className: 'zdir' }, tick, el('b', { textContent: `${dir}/` }), el('small', { textContent: `${plural(inDir.length, 'file')}, ${formatBytes(size)}` }), get));
      }
    }
    const tick = el('input', { type: 'checkbox', checked: picked.has(e.path), ariaLabel: `Pick ${name}` });
    tick.onchange = () => { tick.checked ? picked.add(e.path) : picked.delete(e.path); draw(); };
    // Pictures show as thumbnails, loaded as they scroll into view; other files show their kind.
    const thumb = PICTURE.test(name) ? el('img', { className: 'mini', alt: '', loading: 'lazy', decoding: 'async', src: urlFor(e.file) }) : el('span', { className: 'mini badge', textContent: (name.includes('.') ? name.split('.').pop() : 'file').slice(0, 4).toUpperCase() });
    thumb.onerror = () => thumb.replaceWith(el('span', { className: 'mini badge', textContent: name.split('.').pop().slice(0, 4).toUpperCase() }));
    const open = el('button', { type: 'button', className: 'zopen', ariaLabel: `Preview ${name}` }, thumb, el('span', { className: 'finfo' }, el('b', { textContent: name }), el('small', { textContent: formatBytes(e.file.size) })));
    open.onclick = () => { showing = e.path; mark(); preview.show(e.file, e.path); };
    const dl = downloadLink(e.file, name); dl.textContent = 'Download'; dl.className = 'zdl';
    const li = el('li', { className: dir ? 'zfile indent' : 'zfile' }, tick, open, dl); li.dataset.path = e.path;
    list.append(li); shown++;
  }
  if (vis.length > shown) list.append(el('li', { className: 'zmore', textContent: `And ${plural(vis.length - shown, 'more file')}. Use Find to narrow the list.` }));
  if (!vis.length) list.append(el('li', { className: 'zmore', textContent: 'No file matches.' }));
  mark(); summary();
}

function summary() {
  const vis = visible(), on = vis.filter(e => picked.has(e.path)), size = on.reduce((s, e) => s + e.file.size, 0);
  $('tickall').checked = on.length === vis.length && vis.length > 0; $('tickall').indeterminate = on.length > 0 && on.length < vis.length;
  $('go').disabled = !on.length; $('savefolder').disabled = !on.length;
  $('go').textContent = on.length === 1 ? 'Download the picked file' : `Download ${on.length === vis.length ? 'all' : 'picked'} as ZIP`;
  $('picksum').textContent = `${on.length} of ${plural(vis.length, 'file')} picked, ${formatBytes(size)}.`;
}

$('file').addEventListener('change', async () => {
  job?.stop(); preview.close();
  for (const u of urls.values()) URL.revokeObjectURL(u); urls.clear();
  $('out').textContent = ''; $('unzipview').hidden = true; $('ziplist').textContent = ''; entries = []; picked = new Set();
  zip = $('file').files[0]; if (!zip) { $('info').textContent = ''; return; }
  const mine = zip; base = zip.name.replace(/\.zip$/i, '') || 'files';
  $('info').replaceChildren(...busy('Opening the ZIP...'));
  try {
    const got = await unzipFile(zip); if (zip !== mine) return;
    entries = got.map(({ path, data }) => ({ path, file: new File([data], path.split('/').pop(), { type: typeFor(path) }) }));
  } catch (e) {
    $('info').textContent = /compression|invalid|encrypt|unknown/i.test(e.message) ? `Could not open ${zip.name}. It may be password protected, damaged, or not a ZIP file.` : e.message;
    return;
  }
  const real = entries.filter(e => !JUNK.test(e.path)), junk = entries.length - real.length;
  const total = real.reduce((s, e) => s + e.file.size, 0), dirs = new Set(real.map(e => split(e.path)[0]).filter(Boolean)).size;
  for (const e of real) picked.add(e.path);
  $('info').textContent = '';
  $('unzipsum').replaceChildren(el('strong', { textContent: `${plural(real.length, 'file')}${dirs ? ` in ${plural(dirs, 'folder')}` : ''}.` }), ` The ZIP is ${formatBytes(zip.size)} and unpacks to ${formatBytes(total)}.`);
  $('junkrow').hidden = !junk; $('junkcount').textContent = junk;
  $('find').hidden = entries.length < 15;
  $('savefolder').hidden = !window.showDirectoryPicker;
  $('unzipview').hidden = false;
  draw();
});

$('find').addEventListener('input', () => { clearTimeout(draw.t); draw.t = setTimeout(draw, 200); });
$('showjunk').addEventListener('change', draw);
$('tickall').addEventListener('change', () => { for (const e of visible()) $('tickall').checked ? picked.add(e.path) : picked.delete(e.path); draw(); });
// List or picture grid; the choice is kept for this tab.
const setLook = look => {
  $('ziplist').classList.toggle('zgrid', look === 'grid');
  for (const b of document.querySelectorAll('#ziplook button')) b.setAttribute('aria-pressed', String(b.dataset.look === look));
  try { sessionStorage.setItem('extract-zip:look', look); } catch { /* storage off */ }
};
for (const b of document.querySelectorAll('#ziplook button')) b.addEventListener('click', () => setLook(b.dataset.look));
setLook(sessionStorage.getItem('extract-zip:look') || 'list');

// Packs some of the files into a new ZIP, with progress, and shows it as a result row.
async function pack(list, name) {
  const out = $('out'), prog = $('progress'), bar = $('bar');
  out.textContent = ''; job?.stop();
  prog.hidden = false; bar.max = list.length; bar.value = 0; $('go').disabled = true;
  prog.querySelector('span').textContent = `0 of ${plural(list.length, 'file')}`;
  const j = zipFiles(list, 6, k => { bar.value = k; prog.querySelector('span').textContent = `${k} of ${plural(list.length, 'file')}`; }); job = j;
  try {
    const blob = await j.done, li = el('li'), size = list.reduce((s, e) => s + e.file.size, 0); out.append(li);
    resultItem(li, blob, name, `${plural(list.length, 'file')}, ${formatBytes(size)} packed to ${formatBytes(blob.size)}`);
    li.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  } catch (e) { out.textContent = e.message === 'Stopped' ? 'Stopped. Nothing was made.' : e.message; }
  finally { prog.hidden = true; job = null; summary(); }
}
const chosen = () => visible().filter(e => picked.has(e.path));
$('go').addEventListener('click', () => {
  const list = chosen(); if (!list.length) return;
  if (list.length === 1) { const li = el('li'); $('out').replaceChildren(li); resultItem(li, list[0].file, list[0].file.name, formatBytes(list[0].file.size)); return; }
  pack(list, list.length === visible().length ? `${base}-unzipped.zip` : `${base}-picked.zip`);
});
$('stop').addEventListener('click', () => job?.stop());
$('savefolder').addEventListener('click', async () => {
  const list = chosen(), out = $('out'); if (!list.length) return;
  out.textContent = '';
  try {
    const r = await saveToFolder(list, k => { out.textContent = `Saving ${k} of ${plural(list.length, 'file')}...`; });
    if (r) out.replaceChildren(el('li', { className: 'savedmsg', textContent: `Saved ${plural(r.count, 'file')} into the folder "${r.folder}", with their folders.` }));
  } catch (e) { out.textContent = e.name === 'AbortError' ? '' : `Could not save there: ${e.message}`; }
});
