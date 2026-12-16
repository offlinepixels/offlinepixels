// Why: shows the files made on this page before, on this device, under the results, with Delete all.
import { listRecent } from './listRecent.js';
import { deleteRecent } from './deleteRecent.js';
import { askConfirm } from './askConfirm.js';
import { recentRow } from './recentRow.js';

export async function showRecent(after) {
  const items = await listRecent().catch(() => []);
  if (!items.length) return;
  const sec = document.createElement('section'); sec.className = 'recent';
  const head = document.createElement('div'); head.className = 'recenthead';
  const title = document.createElement('h2'); title.textContent = 'Your recent files';
  const all = Object.assign(document.createElement('button'), { type: 'button', className: 'danger', textContent: 'Delete all' });
  head.append(title, all);
  const note = Object.assign(document.createElement('p'), { className: 'note', textContent: 'Made earlier on this page. They are kept only in this browser, on this device, and deleted after 7 days.' });
  const ul = document.createElement('ul'); ul.className = 'recentlist';
  let live = true;
  const check = () => { if (!ul.children.length) { live = false; sec.remove(); } };
  for (const r of items) ul.append(recentRow(r, check));
  // The countdown shows seconds, so it is redrawn every second.
  const timer = setInterval(() => { if (!live) return clearInterval(timer); [...ul.children].forEach(li => li.tick()); }, 1000);
  all.onclick = async () => { if (!await askConfirm(`Delete all ${ul.children.length} recent files from this page?`, { detail: 'Files you already downloaded stay on your device.', yes: 'Delete all' })) return; await deleteRecent(); ul.textContent = ''; check(); };
  sec.append(head, note, ul);
  after.after(sec);
}
