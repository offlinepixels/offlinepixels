// Why: saves every finished download in a results list as it appears or is renamed, so a reload can show them again.
import { keepForTab } from './keepForTab.js';

export function watchResults(out) {
  let timer;
  const save = async () => {
    const links = [...out.querySelectorAll('a[download]')].filter(a => !a.closest('.ziprow') && a.href.startsWith('blob:'));
    const items = await Promise.all(links.map(async a => {
      const row = (a.closest('li, p') || a.parentNode).cloneNode(true);
      row.querySelectorAll('a, button, input, .namerow, img, canvas, .compare').forEach(n => n.remove());
      return { blob: await (await fetch(a.href)).blob(), name: a.download, detail: row.textContent.replace(/\s+/g, ' ').trim() };
    }));
    await keepForTab('out', items);
  };
  new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(() => save().catch(() => {}), 400); })
    .observe(out, { childList: true, subtree: true, attributes: true, attributeFilter: ['download'] });
}
