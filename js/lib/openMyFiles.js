// Why: the My files tab opens a sheet (not a page, so nothing to index) with every file made on this device, grouped by tool, each with Download, its delete countdown, and a delete button.
import { listRecent } from './listRecent.js';
import { deleteRecent } from './deleteRecent.js';
import { askConfirm } from './askConfirm.js';
import { recentRow } from './recentRow.js';

const toolName = path => {
  const link = document.querySelector(`a[href="${path}"] strong`);
  if (link) return link.textContent;
  const slug = path.replace(/\//g, '').replace(/-/g, ' ');
  return slug ? slug[0].toUpperCase() + slug.slice(1) : 'Home';
};
let dlg;

export async function openMyFiles() {
  dlg ||= build();
  await dlg.fill();
  if (!dlg.open) dlg.showModal();
}

function build() {
  const d = document.createElement('dialog');
  d.className = 'quick myfiles';
  d.setAttribute('aria-label', 'My files');
  d.innerHTML = `<div class="qin">
<div class="qhead"><strong>My files</strong><button type="button" class="qx" aria-label="Close">&times;</button></div>
<p class="note">Files you made on this device. They are kept only in this browser and delete themselves after 7 days.</p>
<div class="mfbody"></div>
<p class="qfoot"><button type="button" class="danger mfall">Delete all</button><span>Nothing is uploaded</span></p>
</div>`;
  const body = d.querySelector('.mfbody');
  let timer = 0;
  const empty = () => { if (!body.querySelector('li')) { body.innerHTML = '<p class="note">No files yet.</p>'; d.querySelector('.mfall').hidden = true; } };
  d.fill = async () => {
    const items = await listRecent('').catch(() => []);
    const groups = new Map();
    for (const r of items) { if (!groups.has(r.path)) groups.set(r.path, []); groups.get(r.path).push(r); }
    body.textContent = '';
    d.querySelector('.mfall').hidden = !items.length;
    for (const [path, rows] of groups) {
      const h = Object.assign(document.createElement('h3'), { className: 'mftool' });
      h.append(Object.assign(document.createElement('a'), { href: path, textContent: toolName(path) }));
      const ul = document.createElement('ul'); ul.className = 'recentlist';
      for (const r of rows) ul.append(recentRow(r, () => { if (!ul.children.length) { h.remove(); ul.remove(); } empty(); }));
      body.append(h, ul);
    }
    empty();
    clearInterval(timer);
    timer = setInterval(() => body.querySelectorAll('li').forEach(li => li.tick()), 1000);
  };
  d.querySelector('.qx').onclick = () => d.close();
  d.addEventListener('click', e => { if (e.target === d) d.close(); });
  d.addEventListener('close', () => clearInterval(timer));
  d.querySelector('.mfall').onclick = async () => {
    const n = body.querySelectorAll('li').length;
    if (!await askConfirm(`Delete all ${n} files from this browser?`, { detail: 'They are removed from this browser only. Files you already downloaded stay on your device.', yes: 'Delete all' })) return;
    await deleteRecent(null, '');
    body.textContent = ''; empty();
  };
  document.body.append(d);
  return d;
}
