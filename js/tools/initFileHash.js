// Wires the file-hash page: compute SHA checksums per file and flag any that match the expected hash.
import { hashBuffer } from '../lib/hashBuffer.js';
import { formatBytes } from '../lib/formatBytes.js';

const $ = id => document.getElementById(id);
const ALGOS = ['SHA-256', 'SHA-1', 'SHA-384', 'SHA-512'];

$('go').addEventListener('click', async () => {
  const expect = $('expect').value.trim().toLowerCase(), out = $('out'); out.textContent = '';
  for (const file of $('files').files) {
    const h2 = document.createElement('h2'), table = document.createElement('table');
    h2.textContent = `${file.name} (${formatBytes(file.size)}): reading...`; out.append(h2, table);
    const buf = await file.arrayBuffer();
    for (const algo of ALGOS) {
      const hex = await hashBuffer(buf, algo), tr = table.insertRow();
      tr.insertCell().textContent = algo;
      const td = tr.insertCell(); td.innerHTML = '<code></code>'; td.firstChild.textContent = hex;
      if (expect) tr.insertCell().textContent = hex === expect ? 'MATCH' : '';
    }
    h2.textContent = `${file.name} (${formatBytes(file.size)})`;
    if (expect && !table.textContent.includes('MATCH')) h2.textContent += ': no hash matches the expected value';
  }
});
