// Wires the remove-metadata page: shows what each picked image hides, lets people delete single details, edit them, or add new ones, and saves JPG and PNG without touching the pixels. "Remove all" wipes everything personal; each saved file is read again to check.
import { track } from '../lib/track.js';
import { loadImage } from '../lib/loadImage.js';
import { imageToBlob } from '../lib/imageToBlob.js';
import { outputType } from '../lib/outputType.js';
import { readQuality } from '../lib/readQuality.js';
import { formatBytes } from '../lib/formatBytes.js';
import { previewPicks } from '../lib/previewPicks.js';
import { resultItem } from '../lib/resultItem.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';
import { readMetadata } from '../lib/readMetadata.js';
import { readImageMeta } from '../lib/readImageMeta.js';
import { writeImageMeta } from '../lib/writeImageMeta.js';
import { exifFields, knownTags } from '../lib/exifFields.js';
import { readExifField } from '../lib/readExifField.js';
import { writeExifField } from '../lib/writeExifField.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
// Orientation keeps photos upright and the color profile keeps colors right; neither says anything about you.
const personal = r => r.label !== 'Color profile' && r.label !== 'Orientation';
const ORDER = { high: 0, medium: 1, low: 2, '': 3 };
const INPUT = { text: 'text', date: 'datetime-local', gps: 'text', number: 'number' };
let states = [];
previewPicks($('files'));

// A row: label, value (an edit box when it can be edited), and a delete button that toggles.
function makeRow(st, { label, risk = '', show, edit, kind, info }) {
  const row = { deleted: false, edit, label };
  const dt = el('dt', { className: risk, textContent: label });
  let dd;
  if (kind && st.meta) {
    row.input = el('input', { type: INPUT[kind], value: edit ?? '', placeholder: kind === 'gps' ? 'latitude, longitude' : '' });
    if (kind === 'date') row.input.step = 1;
    row.input.setAttribute('aria-label', label);
    dd = el('dd', { className: risk }, row.input);
  } else dd = el('dd', { className: risk + (info ? ' info' : ''), textContent: show });
  const x = el('button', { type: 'button', className: 'mdel', textContent: '×', title: `Delete ${label}` });
  x.setAttribute('aria-label', `Delete ${label}`);
  row.toggle = on => {
    row.deleted = on ?? !row.deleted;
    for (const n of [dt, dd]) n.classList.toggle('gone', row.deleted);
    if (row.input) row.input.disabled = row.deleted;
    x.textContent = row.deleted ? '↺' : '×';
    x.title = x.ariaLabel = `${row.deleted ? 'Keep' : 'Delete'} ${label}`;
  };
  x.onclick = () => { row.toggle(); track('metadata_action', { action: row.deleted ? 'delete_detail' : 'keep_detail', field: row.f?.k || 'other' }); };
  row.nodes = info || !st.meta ? [dt, dd, el('span')] : [dt, dd, x];
  return row;
}

async function showFound() {
  const box = $('found'), files = [...$('files').files];
  box.replaceChildren(); states = [];
  for (const [i, file] of files.entries()) {
    const meta = await readImageMeta(file).catch(() => null), st = { file, meta: meta?.kind ? meta : null, rows: [] };
    states.push(st);
    const specs = [];
    if (st.meta) {
      const ex = st.meta.exif;
      for (const f of exifFields) { const v = readExifField(ex, f); if (v) specs.push({ f, label: f.label, risk: f.risk, show: v.show, edit: v.edit, kind: f.edit }); }
      const other = [...ex.ifd0.keys()].filter(t => !knownTags.ifd0.has(t)).length + [...ex.exif.keys()].filter(t => !knownTags.exif.has(t) && t !== 0x927C).length;
      if (other) specs.push({ other: true, label: 'Other camera data', risk: 'low', show: `${other} more technical item${other > 1 ? 's' : ''}` });
      if (ex.exif.has(0x927C)) specs.push({ label: "Camera maker's private notes", risk: 'medium', show: 'always removed when you save', info: true });
      if (ex.thumb) specs.push({ label: 'Small preview image', risk: 'medium', show: 'always removed when you save (it can still show the photo before cropping)', info: true });
      for (const b of st.meta.blocks) if (b.label) specs.push({ block: b, label: b.label, risk: b.risk, show: b.value });
    } else for (const r of await readMetadata(file).catch(() => [])) specs.push({ label: r.label, risk: r.risk, show: r.value });
    specs.sort((a, b) => ORDER[a.risk] - ORDER[b.risk]);
    const dl = el('dl');
    for (const s of specs) { const row = Object.assign(makeRow(st, s), { f: s.f, other: s.other, block: s.block }); st.rows.push(row); dl.append(...row.nodes); }
    const count = specs.filter(s => !s.info && personal(s)).length, where = specs.some(s => s.f?.k === 'location');
    const risky = specs.filter(s => s.risk === 'high').length;
    st.tick = el('input', { type: 'checkbox', checked: true, title: 'Include in changes to all ticked images' });
    const sum = el('summary', {}, ...(files.length > 1 ? [el('label', { className: 'mtick' }, st.tick)] : []), el('b', { textContent: file.name }), ' ',
      count ? el('span', { className: 'mcount' }, `${count} hidden detail${count > 1 ? 's' : ''}`) : el('span', { className: 'clean' }, 'No hidden details found'),
      ...(where ? [' ', el('span', { className: 'chip high' }, 'includes location')] : risky ? [' ', el('span', { className: 'chip high' }, `${risky} personal`)] : []));
    const panel = el('details', { className: 'metafile', open: i < 3 }, sum, dl);
    if (st.meta) {
      // Add a detail: pick one this photo does not have yet.
      const pick = el('select', { className: 'madd' }, el('option', { value: '', textContent: '+ Add a detail' }));
      const refresh = () => { pick.replaceChildren(pick.firstChild, ...exifFields.filter(f => f.add && !st.rows.some(r => r.f === f)).map(f => el('option', { value: f.k, textContent: f.label }))); };
      refresh();
      // Finds this image's row for a detail, adding an empty one if the image does not have it yet.
      st.rowFor = f => {
        let row = st.rows.find(r => r.f === f);
        if (!row) { row = Object.assign(makeRow(st, { label: f.label, risk: f.risk, edit: '', kind: f.edit }), { f, added: true }); st.rows.push(row); dl.append(...row.nodes); refresh(); }
        return row;
      };
      pick.onchange = () => {
        const f = exifFields.find(x => x.k === pick.value); pick.value = ''; if (!f) return;
        st.rowFor(f).input.focus();
        track('metadata_action', { action: 'add_detail', field: f.k });
      };
      const wipe = el('button', { type: 'button', className: 'danger mwipe', textContent: 'Delete all in this image' });
      wipe.onclick = () => { for (const r of st.rows) if (!r.added) r.toggle(true); track('metadata_action', { action: 'delete_all_in_image' }); };
      panel.append(el('div', { className: 'mtools' }, pick, wipe));
    } else panel.append(el('p', { className: 'note', textContent: 'Editing works on JPG, PNG, and HEIC with camera details. This file can still have everything removed.' }));
    box.append(panel);
  }
  $('qualityRow').hidden = states.length > 0 && states.every(s => s.meta);
  $('bulk').hidden = states.filter(s => s.meta).length < 2;
}

// Changes to all ticked images at once: set or delete one detail everywhere, or move every date by the same amount.
const ticked = () => states.filter(s => s.meta && s.tick.checked);
const bulkField = () => exifFields.find(f => f.k === $('bulkfield').value);
$('bulkfield').append(...exifFields.filter(f => f.edit).map(f => el('option', { value: f.k, textContent: f.label })));
const bulkKind = () => { const f = bulkField(); $('bulkvalue').type = INPUT[f.edit]; $('bulkvalue').step = f.edit === 'date' ? 1 : ''; $('bulkvalue').placeholder = f.edit === 'gps' ? 'latitude, longitude' : ''; $('bulkvalue').value = ''; };
$('bulkfield').addEventListener('change', bulkKind); bulkKind();
const bulkSay = text => { $('bulknote').textContent = text; };
$('bulkset').onclick = () => {
  const f = bulkField(), v = $('bulkvalue').value.trim(), list = ticked();
  if (!v) { bulkSay(`Type the ${f.label.toLowerCase()} first.`); return; }
  for (const st of list) { const row = st.rowFor(f); row.toggle(false); row.input.value = v; }
  track('metadata_action', { action: 'bulk_set', field: f.k, images: list.length });
  bulkSay(`${f.label} set on ${list.length} image${list.length === 1 ? '' : 's'}. Press Save my changes to keep it.`);
};
$('bulkdel').onclick = () => {
  const f = bulkField(), list = ticked();
  let n = 0;
  for (const st of list) { const row = st.rows.find(r => r.f === f); if (row && !row.added) { row.toggle(true); n++; } }
  track('metadata_action', { action: 'bulk_delete', field: f.k, images: n });
  bulkSay(n ? `${f.label} marked for deletion in ${n} image${n === 1 ? '' : 's'}. Press Save my changes to keep it.` : `None of the ticked images has a ${f.label.toLowerCase()}.`);
};
// Dates are moved as plain clock times, so the photos keep their order and the gaps between them.
$('bulkshift').onclick = () => {
  const mins = (+$('shiftdays').value || 0) * 1440 + (+$('shifthours').value || 0) * 60 + (+$('shiftmins').value || 0), sign = $('shiftdir').value === 'back' ? -1 : 1;
  if (!mins) { bulkSay('Type how many days, hours, or minutes to move the dates.'); return; }
  let n = 0;
  for (const st of ticked()) for (const r of st.rows) {
    if (r.f?.edit !== 'date' || r.deleted || !r.input.value) continue;
    const t = new Date(r.input.value.length === 16 ? `${r.input.value}:00Z` : `${r.input.value}Z`);
    if (isNaN(t)) continue;
    r.input.value = new Date(t.getTime() + sign * mins * 60000).toISOString().slice(0, 19);
    n++;
  }
  track('metadata_action', { action: 'shift_dates', dates: n });
  bulkSay(n ? `${n} date${n === 1 ? '' : 's'} moved. Press Save my changes to keep them.` : 'The ticked images have no dates to move.');
};
$('files').addEventListener('change', showFound);

// Applies one image's deletions and edits to a copy of its details, then writes the file.
function withChanges(st) {
  const src = st.meta.exif, model = { ifd0: new Map(src.ifd0), exif: new Map(src.exif), gps: new Map(src.gps) }, dropped = new Set();
  for (const r of st.rows) {
    if (r.block) { if (r.deleted) dropped.add(r.block); continue; }
    if (r.other && r.deleted) { for (const t of [...model.ifd0.keys()]) if (!knownTags.ifd0.has(t)) model.ifd0.delete(t); for (const t of [...model.exif.keys()]) if (!knownTags.exif.has(t)) model.exif.delete(t); continue; }
    if (!r.f) continue;
    if (r.deleted) { writeExifField(model, r.f, null); if (r.f.k === 'location') for (const t of [...model.gps.keys()]) if (t !== 5 && t !== 6) model.gps.delete(t); continue; }
    const v = r.input?.value.trim();
    if (r.input && v !== (r.edit ?? '')) writeExifField(model, r.f, v ? v : null);
  }
  return writeImageMeta({ ...st.meta, exif: model }, dropped);
}
// Everything personal goes: only the orientation (keeps the photo upright) and the color profile stay.
function wiped(st) {
  const o = st.meta.exif.ifd0.get(0x0112), model = { ifd0: new Map(o ? [[0x0112, o]] : []), exif: new Map(), gps: new Map() };
  return writeImageMeta({ ...st.meta, exif: model }, new Set(st.meta.blocks.filter(b => b.label && b.group !== 'icc')));
}

async function run(mode) {
  const out = $('out'); out.textContent = '';
  if (!states.length) { out.textContent = 'Choose some images first.'; return; }
  for (const st of states) {
    const { file } = st, li = document.createElement('li'); out.append(li);
    try {
      let blob, how;
      if (st.meta) { blob = mode === 'save' ? withChanges(st) : wiped(st); how = 'picture untouched'; }
      else if (mode === 'save') { li.textContent = `${file.name}: editing works on JPG, PNG, and HEIC with camera details. Use Remove all metadata for this one.`; continue; }
      else { blob = await imageToBlob(await loadImage(file), outputType(file, ''), readQuality($('quality'), 92)); how = 're-saved'; }
      // Read the saved file again, so the result is checked rather than promised.
      const left = (await readMetadata(blob).catch(() => [])).filter(personal).length;
      const said = mode === 'save' ? `changes saved, ${left} detail${left === 1 ? '' : 's'} kept` : left ? `${left} hidden detail${left > 1 ? 's' : ''} left` : 'everything personal removed, checked';
      // Edited files keep their own name, so nothing about the name says they were changed.
      const name = mode === 'save' ? file.name : file.name.replace(/(\.[^.]+)?$/, '-clean$1').replace(/\.(heic|heif)$/i, st.meta ? '.$1' : '.jpg');
      resultItem(li, blob, name, `${said}, ${how}, ${formatBytes(blob.size)}`, { from: file.size });
    } catch (e) { li.textContent = `${file.name}: ${e.message}`; }
  }
  addDownloadAll(out, mode === 'save' ? 'edited-images.zip' : 'clean-images.zip');
}
$('go').addEventListener('click', () => run('wipe'));
$('save').addEventListener('click', () => run('save'));
