// Wires Protect or unlock a PDF: add a password (AES-256) with print, copy, and edit limits, or remove a password the person types; one password for every picked PDF.
import { lockPdf } from '../lib/lockPdf.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';
import { track } from '../lib/track.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
let mode = 'lock';

function setMode(m) {
  mode = m;
  document.querySelectorAll('[data-mode]').forEach(x => x.setAttribute('aria-pressed', x.dataset.mode === m));
  $('againrow').hidden = $('limits').hidden = m !== 'lock';
  $('go').textContent = m === 'lock' ? 'Protect PDF' : 'Remove password';
  $('password').autocomplete = m === 'lock' ? 'new-password' : 'current-password';
  $('out').textContent = ''; check();
}
for (const b of document.querySelectorAll('[data-mode]')) b.addEventListener('click', () => setMode(b.dataset.mode));
$('show').addEventListener('change', () => { $('password').type = $('again').type = $('show').checked ? 'text' : 'password'; });

// A plain hint on the password while typing; nothing is stored or sent.
function check() {
  const p = $('password').value, a = $('again').value;
  let text = '';
  if (mode === 'lock' && p) {
    if (a && a !== p) text = 'The two passwords are not the same yet.';
    else if (p.length < 8) text = 'Short passwords are easy to guess. Three or four random words are strong and easy to remember.';
  }
  if (mode === 'unlock' && !p) text = 'Leave it empty only for a PDF that opens without a password but blocks printing or copying.';
  $('pwnote').textContent = text;
}
for (const id of ['password', 'again']) $(id).addEventListener('input', check);
$('files').addEventListener('change', () => {
  const f = [...$('files').files];
  $('info').textContent = f.length ? `${f.length} ${f.length === 1 ? 'PDF' : 'PDFs'}, ${formatBytes(f.reduce((s, x) => s + x.size, 0))}` : '';
  $('out').textContent = '';
});

$('go').addEventListener('click', async () => {
  const out = $('out'), files = [...$('files').files], password = $('password').value;
  out.textContent = '';
  if (!files.length) { out.textContent = 'Choose a PDF first.'; return; }
  if (mode === 'lock') {
    if (!password) { $('password').focus(); out.textContent = 'Type a password first.'; return; }
    if (password !== $('again').value) { $('again').focus(); out.textContent = 'Type the same password twice, so a typing mistake cannot lock you out.'; return; }
  }
  const go = $('go'); go.disabled = true;
  for (const file of files) {
    const li = out.appendChild(el('li', { textContent: `${mode === 'lock' ? 'Protecting' : 'Unlocking'} ${file.name}...` }));
    try {
      const bytes = await lockPdf(await file.arrayBuffer(), { lock: mode === 'lock', password, allowPrint: $('print').checked, allowCopy: $('copy').checked, allowEdit: $('edit').checked });
      const blob = new Blob([bytes], { type: 'application/pdf' }), base = file.name.replace(/\.pdf$/i, '');
      resultItem(li, blob, `${base}-${mode === 'lock' ? 'protected' : 'unlocked'}.pdf`, `${formatBytes(blob.size)}, ${mode === 'lock' ? 'opens only with the password' : 'opens without a password'}`);
    } catch (e) { li.textContent = `${file.name}: ${e.message}`; }
  }
  addDownloadAll(out, mode === 'lock' ? 'protected-pdfs.zip' : 'unlocked-pdfs.zip');
  go.disabled = false;
  // Only what was done and how many; never the password.
  track('protect_pdf', { action: mode, count: files.length });
});
setMode('lock');
