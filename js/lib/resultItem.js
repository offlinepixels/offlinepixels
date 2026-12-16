// Fills a results row with a thumbnail of the output, an editable file name, details, how much the size changed, and a Download button.
import { downloadLink } from './downloadLink.js';
import { sizeChange } from './sizeChange.js';

// Options: preview (a displayable version, for formats the browser cannot show) and from (the original size in bytes, to show how much it changed).
export function resultItem(li, blob, name, detail, { preview = blob, from } = {}) {
  const a = downloadLink(blob, name);
  a.textContent = 'Download'; a.className = 'dl'; a.title = name;
  const meta = document.createElement('span'); meta.className = 'meta';
  const dot = name.lastIndexOf('.'), ext = dot > 0 ? name.slice(dot) : '';
  const input = Object.assign(document.createElement('input'), { type: 'text', value: ext ? name.slice(0, dot) : name, className: 'rename', title: 'Rename this file' });
    input.addEventListener('input', () => { a.download = (input.value.trim() || 'image') + ext; a.title = a.download; });
  const row = document.createElement('label'); row.className = 'namerow';
  const cap = document.createElement('span'); cap.className = 'namecap'; cap.textContent = 'File name (you can change it)';
  row.append(cap, input, ext);
  meta.append(row, detail);
  if (from) meta.append(sizeChange(from, blob.size));
  const parts = [meta, a];
  if (preview.type.startsWith('image/')) {
    const img = new Image(); img.alt = ''; img.src = preview === blob ? a.href : URL.createObjectURL(preview);
    img.onerror = () => img.remove();
    parts.unshift(img);
  }
  li.className = 'result'; li.replaceChildren(...parts);
  return { a, meta, input };
}
