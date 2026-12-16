// Why: shows the real output size of the first picked file above a tool's main button while its settings change, by running the tool's own save step a moment after the last change.
import { formatBytes } from './formatBytes.js';
import { sizeChange } from './sizeChange.js';

// make(file) returns the Blob the tool would save for that file, or null when it cannot yet (for example, no text typed).
export function liveSize(make) {
  const input = document.querySelector('main.tool input[type=file]'), go = document.getElementById('go');
  if (!input || !go) return () => {};
  const line = Object.assign(document.createElement('div'), { className: 'weight livesize', hidden: true });
  line.setAttribute('aria-live', 'polite');
  go.before(line);
  let timer, run = 0;
  const update = () => {
    clearTimeout(timer);
    const file = input.files[0];
    line.hidden = !file;
    if (!file) return;
    line.textContent = 'Working out the file size...';
    timer = setTimeout(async () => {
      const me = ++run, blob = await make(file).catch(() => null);
      if (me !== run) return;
      if (!blob) { line.textContent = ''; return; }
      line.replaceChildren(`File size${input.files.length > 1 ? ' of the first image' : ''}: ${formatBytes(file.size)} to ${formatBytes(blob.size)} `, sizeChange(file.size, blob.size));
    }, 400);
  };
  input.addEventListener('change', update);
  const box = go.closest('.box') || document;
  for (const ev of ['input', 'change']) box.addEventListener(ev, e => { if (e.target !== input) update(); });
  box.addEventListener('click', e => { const b = e.target.closest('button'); if (b && b !== go && !b.classList.contains('startover') && !b.classList.contains('lockbtn')) update(); });
  return update;
}
