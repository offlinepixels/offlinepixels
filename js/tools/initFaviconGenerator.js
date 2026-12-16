// Wires the favicon-generator page: render the full icon set, pack an .ico, write manifest.json and browserconfig.xml, and list it all in groups.
import { loadImage } from '../lib/loadImage.js';
import { squareCanvas } from '../lib/squareCanvas.js';
import { maskableCanvas } from '../lib/maskableCanvas.js';
import { canvasToBlob } from '../lib/canvasToBlob.js';
import { buildIco } from '../lib/buildIco.js';
import { faviconSet } from '../lib/faviconSet.js';
import { faviconFiles } from '../lib/faviconFiles.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';
import { wireCopyButtons } from '../lib/wireCopyButtons.js';
import { addShrinkButtons } from '../lib/addShrinkButtons.js';

const $ = id => document.getElementById(id);
wireCopyButtons();
addShrinkButtons($('snippet'));

// One folding group of result rows, such as "iPhone and iPad (12 files)".
function group(title, rows, open) {
  const li = document.createElement('li'); li.className = 'fgroup';
  const d = document.createElement('details'); d.open = open;
  const s = document.createElement('summary'); s.textContent = `${title} (${rows.length} ${rows.length === 1 ? 'file' : 'files'})`;
  const ul = document.createElement('ul');
  for (const [name, blob, detail] of rows) { const r = document.createElement('li'); resultItem(r, blob, name, detail); ul.append(r); }
  d.append(s, ul); li.append(d); return li;
}

$('go').addEventListener('click', async () => {
  const file = $('file').files[0], out = $('out'); out.textContent = '';
  if (!file) return;
  try {
    const img = await loadImage(file), bg = $('bg').value, solid = bg || '#ffffff', color = $('color').value;
    const name = $('name').value.trim() || 'My site';
    const png = c => canvasToBlob(c, 'image/png');
    const draw = (size, kind) => kind === 'maskable' ? maskableCanvas(img, size, solid) : squareCanvas(img, size, kind === 'apple' ? solid : bg);
    const ico = await buildIco(await Promise.all([16, 32, 48].map(async size => ({ size, blob: await png(draw(size)) }))));
    const icons = await Promise.all(faviconSet().map(async f => ({ ...f, blob: await png(draw(f.size, f.kind)) })));
    const text = faviconFiles({ name, short: name.slice(0, 12), color, bg: solid });
    const groups = new Map([['Browser tabs', [['favicon.ico', ico, `16, 32, and 48 pixels, ${formatBytes(ico.size)}`]]]]);
    for (const f of icons) {
      if (!groups.has(f.group)) groups.set(f.group, []);
      groups.get(f.group).push([f.name, f.blob, `${f.size} x ${f.size}${f.kind === 'maskable' ? ', safe zone padding' : ''}, ${formatBytes(f.blob.size)}`]);
    }
    const blob = (t, type) => new Blob([t], { type });
    groups.set('Settings files', [
      ['manifest.json', blob(text.manifest, 'application/manifest+json'), 'Name, colors, and icons for installing your site as an app'],
      ['browserconfig.xml', blob(text.browserconfig, 'application/xml'), 'Windows tile icons and color']
    ]);
    let first = true;
    for (const [title, rows] of groups) { out.append(group(title, rows, first)); first = false; }
    $('code').value = text.head;
    addDownloadAll(out, 'favicons.zip');
    $('snippet').hidden = false;
  } catch (e) { out.textContent = e.message; }
});
