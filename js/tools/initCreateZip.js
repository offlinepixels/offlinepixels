// Wires the create-zip page: collect files, pack them into one ZIP download.
import { fileListEditor } from '../lib/fileListEditor.js';
import { zipBlobs } from '../lib/zipBlobs.js';
import { formatBytes } from '../lib/formatBytes.js';
import { downloadLink } from '../lib/downloadLink.js';

const $ = id => document.getElementById(id);
const ed = fileListEditor($('list'), list => { $('go').disabled = !list.length; $('out').textContent = ''; });

$('files').addEventListener('change', () => { ed.add($('files').files); $('files').value = ''; });
$('clear').addEventListener('click', () => ed.clear());

$('go').addEventListener('click', async () => {
  const out = $('out'); out.textContent = 'Working...';
  try {
    const total = ed.list.reduce((s, f) => s + f.size, 0);
    const blob = await zipBlobs(ed.list.map(f => ({ name: f.name, blob: f })), +$('level').value);
    const name = ($('name').value.trim() || 'archive').replace(/\.zip$/i, '') + '.zip';
    out.textContent = '';
    out.append(downloadLink(blob, name), ` ${ed.list.length} files, ${formatBytes(total)} to ${formatBytes(blob.size)}`);
  } catch (e) { out.textContent = e.message; }
});
