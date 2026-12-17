// Why: when the browser's own video tools cannot do a job (an old browser, a file kind like AVI or WMV, a codec it cannot read), this offers the second engine in the results list, with the reason, download and work progress, and Stop.
import { formatBytes } from './formatBytes.js';

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

// run({ onDownload, onProgress, signal }) does the job with runFfmpeg and shows the result itself.
// add: put the offer under what is already listed instead of replacing it.
// auto: start straight away (the person picked the full engine).
export function offerFfmpeg(box, why, run, { label = 'Try the full video engine', add = false, auto = false } = {}) {
  const go = el('button', { type: 'button', textContent: label, className: 'ffgo' });
  const small = el('small', { textContent: 'The first time, your browser downloads the engine (about 10 MB) from this site and keeps it for next time. It runs on this device like everything else: your file is not uploaded.' });
  const li = el('li', { className: 'ffoffer' }, el('p', { textContent: why }), go, small);
  if (add) box.append(li); else box.replaceChildren(li);
  go.addEventListener('click', async () => {
    const bar = el('progress', { max: 1, value: 0 }), text = el('span', { textContent: 'Starting...' });
    const stop = el('button', { type: 'button', textContent: 'Stop' }), ac = new AbortController();
    stop.addEventListener('click', () => ac.abort());
    li.replaceChildren(el('div', { className: 'progress' }, bar, text, ' ', stop));
    const started = performance.now();
    try {
      await run({
        signal: ac.signal,
        onDownload: (got, total) => { bar.value = total ? got / total : 0; text.textContent = `Getting the engine ready, ${formatBytes(got)}${total ? ` of ${formatBytes(total)}` : ''}`; },
        onProgress: share => {
          const spent = (performance.now() - started) / 1000, left = share > 0.05 ? spent / share - spent : 0;
          bar.value = share; text.textContent = `${Math.round(share * 100)}%${left > 1 ? `, about ${Math.ceil(left)} s left` : ''}`;
        },
      });
      if (li.isConnected) li.remove();
    } catch (e) {
      li.replaceChildren(el('p', { textContent: e.name === 'AbortError' ? 'Stopped.' : `The full engine could not do it either: ${e.message || e}` }));
    }
  });
  if (auto) go.click();
  return li;
}
