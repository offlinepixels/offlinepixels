// Why: lets a visitor remove one recent file by its key, or all recent files of a page (default: this page, '' for every page). Tells the tab bar so its count stays right.
import { openHandoffStore } from './openHandoffStore.js';

export async function deleteRecent(key, path = location.pathname) {
  const store = await openHandoffStore('readwrite');
  if (key) store.delete(key);
  else store.delete(IDBKeyRange.bound(`recent:${path}`, `recent:${path}￿`));
  await new Promise((done, fail) => { store.transaction.oncomplete = done; store.transaction.onerror = () => fail(store.transaction.error); });
  dispatchEvent(new Event('recentchange'));
}
