// Wires the file-hash page: each picked file gets a card with a preview and its MD5, SHA-1, SHA-256, SHA-384, and SHA-512 checksums, each with a Copy button. A pasted hash is matched against every file (its kind is told by its length), a pasted checksum list (like SHA256SUMS) checks each file by name, and identical files are pointed out.
import { hashBuffer } from '../lib/hashBuffer.js';
import { md5 } from '../lib/md5.js';
import { readWithProgress } from '../lib/readWithProgress.js';
import { formatBytes } from '../lib/formatBytes.js';
import { downloadLink } from '../lib/downloadLink.js';
import { addFilePreview, PICTURE, typeFor } from '../lib/addFilePreview.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const ALGOS = ['SHA-256', 'MD5', 'SHA-1', 'SHA-512', 'SHA-384'];
const BY_LENGTH = { 32: 'MD5', 40: 'SHA-1', 64: 'SHA-256', 96: 'SHA-384', 128: 'SHA-512' };
// done: [{ file, hashes: { algo: hex }, card }]
let done = [], run = 0;
const preview = addFilePreview($('out'));

// MD5 in a worker when the browser allows it, on the page otherwise.
function md5Off(buf) {
  try {
    const w = new Worker(new URL('../lib/md5Worker.js', import.meta.url), { type: 'module' });
    return new Promise(ok => { w.onmessage = e => { ok(e.data); w.terminate(); }; w.onerror = () => { w.terminate(); ok(md5(buf)); }; w.postMessage(buf); });
  } catch { return Promise.resolve(md5(buf)); }
}

// Reads what was pasted: one hash, or a list of "hash  name" lines as sha256sum and similar tools write them.
function pasted() {
  const list = [];
  for (const line of $('expect').value.split(/\r?\n/).map(l => l.trim()).filter(Boolean)) {
    let m;
    if ((m = line.match(/^([a-f0-9]{32,128})$/i))) list.push({ hex: m[1], name: null });
    else if ((m = line.match(/^([a-f0-9]{32,128})\s+\*?(.+)$/i))) list.push({ hex: m[1], name: m[2] });
    else if ((m = line.match(/^[a-z0-9-]+\s*\((.+)\)\s*=\s*([a-f0-9]{32,128})$/i))) list.push({ hex: m[2], name: m[1] });
  }
  return list.map(x => ({ hex: x.hex.toLowerCase(), name: x.name?.trim() || null })).filter(x => BY_LENGTH[x.hex.length]);
}

// Marks every hash that matches what was pasted, and says plainly per file and overall.
function check() {
  const want = pasted(), raw = $('expect').value.trim(), sum = $('hashsum');
  for (const d of done) {
    for (const r of d.card.querySelectorAll('.hrow')) r.classList.remove('match');
    d.card.classList.remove('good', 'bad');
    d.verdict.textContent = ''; d.verdict.className = 'verdict';
  }
  $('expecthint').textContent = raw && !want.length ? 'That does not look like an MD5, SHA-1, or SHA-256 to 512 hash. Paste only the letters and numbers.' : want.length === 1 && !want[0].name ? `This looks like ${BY_LENGTH[want[0].hex.length]}.` : want.length ? `${plural(want.length, 'checksum')} pasted.` : '';
  if (!want.length || !done.length) { sum.textContent = done.length ? identical() : ''; return; }
  let hits = 0, checked = 0;
  for (const d of done) {
    // A named line only checks the file with that name; a bare hash checks every file.
    const mine = want.filter(x => !x.name || x.name.split(/[\\/]/).pop() === d.file.name);
    if (!mine.length) continue;
    checked++;
    const algo = BY_LENGTH[mine[0].hex.length], ok = mine.some(x => d.hashes[BY_LENGTH[x.hex.length]] === x.hex);
    if (ok) { hits++; for (const x of mine) { const r = d.card.querySelector(`.hrow[data-algo="${BY_LENGTH[x.hex.length]}"]`); if (r && d.hashes[r.dataset.algo] === x.hex) { r.classList.add('match'); const f = r.closest('details'); if (f) f.open = true; } } }
    d.card.classList.add(ok ? 'good' : 'bad');
    d.verdict.className = `verdict ${ok ? 'ok' : 'bad'}`;
    d.verdict.textContent = ok ? `${algo} matches` : `${algo} does not match`;
  }
  const named = want.some(x => x.name);
  sum.replaceChildren(el('strong', { textContent: hits ? (named ? `${hits} of ${plural(checked, 'listed file')} ${hits === 1 ? 'matches' : 'match'}.` : `Match: ${done.filter(d => d.card.classList.contains('good')).map(d => d.file.name).join(', ')}.`) : 'No match. The file is different from the one the hash was made from, or the hash is for another file.' }), ' ', identical());
}
// Files with the same SHA-256 are the same, byte for byte.
function identical() {
  const groups = {}; for (const d of done) (groups[d.hashes['SHA-256']] ||= []).push(d.file.name);
  const same = Object.values(groups).filter(g => g.length > 1);
  return same.length ? `Identical files: ${same.map(g => g.join(' and ')).join('; ')}.` : '';
}

function card(file) {
  const thumb = PICTURE.test(file.name) ? el('img', { className: 'fthumb', alt: '', src: URL.createObjectURL(file.type ? file : new Blob([file], { type: typeFor(file.name) })) }) : el('span', { className: 'fthumb badge', textContent: (file.name.includes('.') ? file.name.split('.').pop() : 'file').slice(0, 4).toUpperCase() });
  const open = el('button', { type: 'button', className: 'thumbbtn', ariaLabel: `Preview ${file.name}` }, thumb);
  open.onclick = () => preview.show(file);
  const verdict = el('span', { className: 'verdict' }), bar = el('progress', { max: 1, value: 0, className: 'hashbar' }), rows = el('div', { className: 'hrows' }), more = el('div', { className: 'hrows' });
  // The long, less used checksums wait behind a labeled fold, so each card stays short.
  const fold = el('details', { className: 'sidefold hashfold', hidden: true },
    el('summary', {}, el('span', { className: 'foldtitle' }, el('b', { textContent: 'More checksums' }), el('span', { textContent: 'SHA-1, SHA-512, SHA-384' })), el('span', { className: 'foldact', ariaHidden: 'true' })), more);
  const li = el('li', { className: 'fcard hcard' }, open, el('div', { className: 'fbody' }, el('b', { className: 'fname', textContent: file.name }), el('div', { className: 'fline' }, verdict, el('span', { textContent: formatBytes(file.size) })), bar, rows, fold));
  return { li, verdict, bar, rows, more, fold };
}
function row(algo, hex) {
  const copy = el('button', { type: 'button', className: 'copybtn', textContent: 'Copy' });
  copy.onclick = async () => { try { await navigator.clipboard.writeText(hex); copy.textContent = 'Copied'; setTimeout(() => { copy.textContent = 'Copy'; }, 1500); } catch { copy.textContent = 'Select it'; } };
  const r = el('div', { className: 'hrow' }, el('span', { className: 'halgo', textContent: algo }), el('code', { textContent: hex }), copy);
  r.dataset.algo = algo;
  if (algo === 'MD5') r.title = 'MD5 shows a file is the same, but it is not safe against deliberate tampering. Prefer SHA-256.';
  return r;
}

$('files').addEventListener('change', async () => {
  const me = ++run, files = [...$('files').files]; done = []; preview.close();
  $('out').textContent = ''; $('lists').hidden = true; $('hashsum').textContent = '';
  for (const file of files) {
    const c = card(file); $('out').append(c.li);
    const buf = await readWithProgress(file, p => { c.bar.value = p * 0.5; });
    if (me !== run) return;
    const hashes = {};
    for (const [k, algo] of ALGOS.entries()) {
      hashes[algo] = algo === 'MD5' ? await md5Off(buf.slice(0)) : await hashBuffer(buf, algo);
      if (me !== run) return;
      (k < 2 ? c.rows : c.more).append(row(algo, hashes[algo])); c.fold.hidden = k < 2; c.bar.value = 0.5 + 0.5 * (k + 1) / ALGOS.length;
    }
    c.bar.remove();
    done.push({ file, hashes, card: c.li, verdict: c.verdict });
    check();
  }
  $('lists').hidden = !done.length;
});
$('expect').addEventListener('input', check);

// The checksums of all files in the usual list form, to copy or save next to the files.
const listText = algo => done.map(d => `${d.hashes[algo]}  ${d.file.name}`).join('\n') + '\n';
$('copyall').addEventListener('click', async () => { try { await navigator.clipboard.writeText(listText($('listalgo').value)); $('copyall').textContent = 'Copied'; setTimeout(() => { $('copyall').textContent = 'Copy list'; }, 1500); } catch { /* no clipboard */ } });
$('savelist').addEventListener('click', () => {
  const algo = $('listalgo').value, a = downloadLink(new Blob([listText(algo)], { type: 'text/plain' }), `${algo.replace('-', '').toUpperCase()}SUMS.txt`);
  a.hidden = true; document.body.append(a); a.click(); a.remove();
});
