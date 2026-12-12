// Wires the file-info page: show each file's real type from its signature bytes, plus size, dates, and dimensions.
import { detectFileType } from '../lib/detectFileType.js';
import { loadImage } from '../lib/loadImage.js';
import { toHex } from '../lib/toHex.js';
import { formatBytes } from '../lib/formatBytes.js';

const $ = id => document.getElementById(id);

$('files').addEventListener('change', async () => {
  const out = $('out'); out.textContent = '';
  for (const file of $('files').files) {
    const head = new Uint8Array(await file.slice(0, 512).arrayBuffer());
    const t = detectFileType(head), ext = (file.name.match(/\.([^.]+)$/) || [])[1]?.toLowerCase() || '';
    let extNote = 'unknown';
    if (t && t.exts) extNote = t.exts.split(' ').includes(ext) ? 'yes' : `no, ".${ext}" does not match (expected .${t.exts.split(' ')[0]})`;
    const rows = [
      ['Size', `${formatBytes(file.size)} (${file.size.toLocaleString()} bytes)`],
      ['Detected type', t ? t.name : 'Unknown binary'],
      ['Extension matches', extNote],
      ['Browser MIME type', file.type || 'none'],
      ['Last modified', new Date(file.lastModified).toLocaleString()],
      ['First 16 bytes', toHex(head.slice(0, 16), ' ')],
    ];
    if (t && /image/.test(t.name)) {
      try { const img = await loadImage(file); rows.push(['Dimensions', `${img.naturalWidth} x ${img.naturalHeight} pixels`]); }
      catch { rows.push(['Dimensions', 'this browser cannot display this image']); }
    }
    const h2 = document.createElement('h2'), table = document.createElement('table');
    h2.textContent = file.name;
    for (const [k, v] of rows) { const tr = table.insertRow(); tr.insertCell().textContent = k; tr.insertCell().textContent = v; }
    out.append(h2, table);
  }
});
