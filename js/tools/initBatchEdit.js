// Wires Batch edit photos: one recipe (resize, look, watermark, format, size limit, names) applied to many photos, a live preview with its file size, and recipes saved in this browser.
import { applyRecipe } from '../lib/applyRecipe.js';
import { batchName } from '../lib/batchName.js';
import { loadImage } from '../lib/loadImage.js';
import { extForType } from '../lib/extForType.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';
import { track } from '../lib/track.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const KEY = 'batch-recipes', PREVIEW = 900;
const BLANK = { resize: { on: false, long: 1600 }, look: 'original', mark: { on: false, text: '', where: 'bottom-right', opacity: 0.6, size: 5, color: '#ffffff' }, format: 'same', quality: 0.82, under: 0, pattern: '{name}' };
const READY = [
  ['Instagram post', { resize: { on: true, long: 1080 }, format: 'image/jpeg', quality: 0.92, pattern: '{name}-instagram' }],
  ['Email (under 500 KB each)', { resize: { on: true, long: 1600 }, format: 'image/jpeg', quality: 0.85, under: 500, pattern: '{name}' }],
  ['Website (WebP)', { resize: { on: true, long: 1920 }, format: 'image/webp', quality: 0.8, pattern: '{name}' }],
  ['Online shop listing', { resize: { on: true, long: 2000 }, format: 'image/jpeg', quality: 0.9, pattern: 'product-{n}' }],
  ['Watermarked for clients', { resize: { on: true, long: 2048 }, mark: { ...BLANK.mark, on: true, text: 'Proof', where: 'tile', opacity: 0.35, size: 8 }, format: 'image/jpeg', quality: 0.82, pattern: '{name}-proof' }],
  ['Black and white', { look: 'mono', format: 'same', quality: 0.92, pattern: '{name}-bw' }],
].map(([name, r]) => ({ name, r: { ...BLANK, ...r, mark: { ...BLANK.mark, ...r.mark } } }));
let files = [], shown = 0, run = 0;

// Saved recipes live in this browser only, like bookmarks.
const mine = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
const keepMine = list => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* storage is off */ } };
function listRecipes(pick) {
  const own = mine();
  $('recipe').replaceChildren(
    el('option', { value: '', textContent: 'My own steps' }),
    el('optgroup', { label: 'Ready made' }, ...READY.map((x, i) => el('option', { value: 'r' + i, textContent: x.name }))),
    ...(own.length ? [el('optgroup', { label: 'Saved in this browser' }, ...own.map((x, i) => el('option', { value: 'm' + i, textContent: x.name })))] : []));
  $('recipe').value = pick ?? '';
  $('delrecipe').hidden = !$('recipe').value.startsWith('m');
}

// The form holds the recipe; reading and filling it keeps one source of truth.
function read() {
  return {
    resize: { on: $('resizeon').checked, long: Math.max(16, +$('long').value || 1600) },
    look: $('lookon').checked ? $('look').value : 'original',
    mark: { on: $('markon').checked, text: $('marktext').value, where: $('where').value, opacity: +$('opacity').value, size: +$('marksize').value, color: $('markcolor').value },
    format: $('format').value, quality: +$('quality').value, under: Math.max(0, +$('under').value || 0), pattern: $('pattern').value,
  };
}
function fill(r) {
  $('resizeon').checked = r.resize.on; $('long').value = r.resize.long;
  $('lookon').checked = r.look !== 'original'; $('look').value = r.look;
  $('markon').checked = r.mark.on; $('marktext').value = r.mark.text; $('where').value = r.mark.where;
  $('opacity').value = String(r.mark.opacity); $('marksize').value = String(r.mark.size); $('markcolor').value = r.mark.color;
  $('format').value = r.format; $('quality').value = String(r.quality); $('under').value = r.under; $('pattern').value = r.pattern;
}
const pick = v => v.startsWith('r') ? READY[+v.slice(1)]?.r : v.startsWith('m') ? mine()[+v.slice(1)]?.r : null;

async function preview() {
  const me = ++run, file = files[shown], r = read();
  nameExample(r);
  if (!file) return;
  try {
    const img = await loadImage(file), shownRes = await applyRecipe(img, file, r, { long: PREVIEW });
    if (me !== run) return;
    const p = $('preview'); p.width = shownRes.canvas.width; p.height = shownRes.canvas.height; p.getContext('2d').drawImage(shownRes.canvas, 0, 0);
    $('which').textContent = `Photo ${shown + 1} of ${files.length}`;
    $('previewinfo').textContent = 'Working out the file size...';
    // The real saved file for this photo, worked out after the picture shows.
    const real = await applyRecipe(img, file, r);
    if (me !== run) return;
    if (shown === 0) nameExample(r, real);
    $('previewinfo').textContent = `${file.name}: ${img.naturalWidth} x ${img.naturalHeight}, ${formatBytes(file.size)} becomes ${real.width} x ${real.height}, ${formatBytes(real.blob.size)}${real.fits ? '' : ' (smallest it gets, over the limit)'}`;
  } catch (e) { $('previewinfo').textContent = e.message; }
}
function nameExample(r, size) {
  const f = files[0] || { name: 'photo.jpg', type: 'image/jpeg' }, type = r.format === 'same' ? (f.type === 'image/png' ? 'image/png' : f.type === 'image/webp' ? 'image/webp' : 'image/jpeg') : r.format;
  $('nameshow').textContent = `First file: ${batchName(r.pattern, f, 1, Math.max(files.length, 1), size || { width: r.resize.on ? r.resize.long : 1600, height: r.resize.on ? Math.round(r.resize.long * 0.75) : 1200 }, extForType(type))}`;
}
let timer;
function changed() { clearTimeout(timer); timer = setTimeout(preview, 150); }
document.querySelector('.side').addEventListener('input', e => {
  if (e.target.id === 'recipe') {
    const r = pick(e.target.value); if (r) fill(r);
    $('delrecipe').hidden = !e.target.value.startsWith('m');
  } else if (e.target.id !== 'files' && e.target.id !== 'recipename') $('recipe').value = '';
  if (e.target.id !== 'files' && e.target.id !== 'recipename') changed();
});
// A tick in a step's heading turns the step on without opening or closing it.
for (const box of document.querySelectorAll('summary input[type=checkbox]')) box.addEventListener('click', e => e.stopPropagation());

$('saverecipe').addEventListener('click', () => {
  const name = $('recipename').value;
  if (!name.trim()) { $('recipename').focus(); return; }
  const list = mine().filter(x => x.name !== name.trim());
  list.push({ name: name.trim().slice(0, 60), r: read() }); keepMine(list);
  listRecipes('m' + (list.length - 1)); $('recipename').value = '';
});
$('delrecipe').addEventListener('click', () => {
  const v = $('recipe').value; if (!v.startsWith('m')) return;
  const list = mine(); list.splice(+v.slice(1), 1); keepMine(list); listRecipes('');
});

$('files').addEventListener('change', () => {
  files = [...$('files').files]; shown = 0; $('out').textContent = '';
  $('info').textContent = files.length ? `${files.length} ${files.length === 1 ? 'photo' : 'photos'}, ${formatBytes(files.reduce((s, f) => s + f.size, 0))}` : '';
  $('stagehint').hidden = !!files.length; $('view').hidden = !files.length; $('nav').hidden = files.length < 2;
  preview();
});
$('prev').addEventListener('click', () => { shown = (shown - 1 + files.length) % files.length; preview(); });
$('next').addEventListener('click', () => { shown = (shown + 1) % files.length; preview(); });

$('go').addEventListener('click', async () => {
  const out = $('out'); out.textContent = '';
  if (!files.length) { out.textContent = 'Choose your photos first.'; return; }
  const go = $('go'); go.disabled = true;
  const r = read(), used = new Set();
  let n = 0;
  for (const file of files) {
    n++;
    const li = out.appendChild(el('li', { textContent: `Editing ${file.name} (${n} of ${files.length})...` }));
    try {
      const res = await applyRecipe(await loadImage(file), file, r);
      let name = batchName(r.pattern, file, n, files.length, res, extForType(res.type));
      // Two photos with the same new name would overwrite each other in the ZIP, so the second gets a number.
      for (let k = 2; used.has(name.toLowerCase()); k++) name = name.replace(/(-\d+)?(\.\w+)$/, `-${k}$2`);
      used.add(name.toLowerCase());
      resultItem(li, res.blob, name, `${res.width} x ${res.height}, ${formatBytes(res.blob.size)}${res.fits ? '' : ', over the size limit'}`, { from: file.size });
      res.canvas.width = res.canvas.height = 0;
    } catch (e) { li.textContent = `${file.name}: ${e.message}`; }
  }
  addDownloadAll(out, 'edited-photos.zip');
  go.disabled = false;
  track('batch_edit', { count: files.length, resize: r.resize.on ? 1 : 0, look: r.look, watermark: r.mark.on ? 1 : 0, format: r.format.replace('image/', ''), limit: r.under ? 1 : 0 });
});

listRecipes('');
fill(BLANK);
nameExample(read());
