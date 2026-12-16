// Why: saves every finished download in a results list to "Your recent files" as it appears, and follows renames.
import { saveRecent } from './saveRecent.js';
import { renameRecent } from './renameRecent.js';

export function recordResults(out) {
  const keys = new WeakMap();
  const detailOf = a => {
    const row = (a.closest('li, p') || a.parentNode).cloneNode(true);
    row.querySelectorAll('a, button, input, .namerow, img, canvas, .compare, .namecap, .sizechg').forEach(n => n.remove());
    return row.textContent.replace(/\s+/g, ' ').trim();
  };
  const scan = () => {
    for (const a of out.querySelectorAll('a[download]')) {
      if (a.closest('.ziprow') || !a.href.startsWith('blob:')) continue;
      if (keys.has(a)) { keys.get(a).then(k => { if (k && a.download !== a.dataset.savedName) { a.dataset.savedName = a.download; renameRecent(k, a.download); } }); continue; }
      a.dataset.savedName = a.download;
      keys.set(a, fetch(a.href).then(r => r.blob()).then(blob => saveRecent({ blob, name: a.download, detail: detailOf(a) })).catch(() => null));
    }
  };
  let timer;
  new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(scan, 400); })
    .observe(out, { childList: true, subtree: true, attributes: true, attributeFilter: ['download'] });
}
