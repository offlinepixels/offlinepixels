// Wires the extract-zip page: list every file inside a ZIP with its own download link.
import { unzipFile } from '../lib/unzipFile.js';
import { formatBytes } from '../lib/formatBytes.js';
import { downloadLink } from '../lib/downloadLink.js';

const $ = id => document.getElementById(id);

$('file').addEventListener('change', async () => {
  const file = $('file').files[0], out = $('out'), info = $('info');
  out.textContent = ''; info.textContent = '';
  if (!file) return;
  info.textContent = 'Reading...';
  try {
    const entries = await unzipFile(file);
    const total = entries.reduce((s, e) => s + e.data.length, 0);
    info.textContent = `${entries.length} files, ${formatBytes(file.size)} unpacks to ${formatBytes(total)}`;
    out.replaceChildren(...entries.map(({ path, data }) => {
      const li = document.createElement('li'), a = downloadLink(new Blob([data]), path.split('/').pop());
      a.textContent = path; li.append(a, ` ${formatBytes(data.length)}`);
      return li;
    }));
  } catch (e) {
    info.textContent = /compression|invalid|encrypt/i.test(e.message)
      ? `Could not open ${file.name}. It may be password protected or not a ZIP file.` : e.message;
  }
});
