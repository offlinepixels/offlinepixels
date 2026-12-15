// Why: puts results saved before a reload back in the results list, each with its name box and Download button.
import { resultItem } from './resultItem.js';
import { addDownloadAll } from './addDownloadAll.js';

export function showKeptResults(out, items) {
  const note = document.createElement(/^[OU]L$/.test(out.tagName) ? 'li' : 'p');
  note.className = 'note'; note.textContent = 'Your results from before the page reloaded:';
  out.replaceChildren(note);
  for (const { blob, name, detail } of items) {
    const li = document.createElement(note.tagName === 'LI' ? 'li' : 'p');
    resultItem(li, blob, name, detail); out.append(li);
  }
  addDownloadAll(out, location.pathname.replaceAll('/', '') + '.zip');
}
