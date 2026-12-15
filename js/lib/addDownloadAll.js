// Adds a "Download all as ZIP" button to a results list once it holds more than one download link.
import { zipBlobs } from './zipBlobs.js';
import { downloadLink } from './downloadLink.js';

export function addDownloadAll(container, zipName) {
  const links = [...container.querySelectorAll('a[download]')];
  if (links.length < 2) return;
  const row = document.createElement(/^[OU]L$/.test(container.tagName) ? 'li' : 'p');
  row.className = 'ziprow';
  const btn = document.createElement('button'); btn.className = 'zipall';
  btn.textContent = `Download all ${links.length} as ZIP`;
  btn.addEventListener('click', async () => {
    btn.disabled = true; btn.textContent = 'Zipping...';
    try {
      const seen = {};
      const unique = n => { const k = n.toLowerCase(); seen[k] = (seen[k] || 0) + 1; return seen[k] > 1 ? n.replace(/(\.[^.]+)?$/, ` (${seen[k]})$1`) : n; };
      const files = await Promise.all(links.map(async a => ({ name: unique(a.download), blob: await (await fetch(a.href)).blob() })));
      const a = downloadLink(await zipBlobs(files), zipName); a.className = 'dl';
      row.replaceChildren(a); a.click();
    } catch (e) { row.textContent = e.message; }
  });
  row.append(btn); container.prepend(row);
}
