// Why: lists recent files, newest first, for one page (the default) or for every page (path ''), and drops what is older than 7 days or beyond a page's newest 40, so old files do not pile up in the browser.
import { openHandoffStore } from './openHandoffStore.js';

const DAYS = 7, MAX = 40;

export async function listRecent(path = location.pathname) {
  const store = await openHandoffStore('readwrite'), all = [];
  const range = IDBKeyRange.bound(`recent:${path}`, `recent:${path}￿`);
  await new Promise((done, fail) => {
    const walk = store.openCursor(range);
    walk.onerror = () => fail(walk.error);
    walk.onsuccess = () => { const c = walk.result; if (!c) return done(); all.push({ key: c.key, path: c.key.slice(7, c.key.lastIndexOf(':')), ...c.value }); c.continue(); };
  });
  all.sort((a, b) => b.at - a.at);
  const old = Date.now() - DAYS * 864e5;
  const keep = all.filter((r, i) => r.at > old && (!path || i < MAX));
  for (const r of all) if (!keep.includes(r)) store.delete(r.key);
  for (const r of keep) r.expires = r.at + DAYS * 864e5;
  return keep;
}
