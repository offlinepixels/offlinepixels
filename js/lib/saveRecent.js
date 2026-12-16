// Why: keeps a finished file in this browser (never uploaded) so it shows under "Your recent files" on later visits. Returns its key, used to rename or delete it.
import { openHandoffStore } from './openHandoffStore.js';

export async function saveRecent({ blob, name, detail }) {
  const key = `recent:${location.pathname}:${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const store = await openHandoffStore('readwrite');
  store.put({ blob, name, detail, at: Date.now() }, key);
  await new Promise((done, fail) => { store.transaction.oncomplete = done; store.transaction.onerror = () => fail(store.transaction.error); });
  dispatchEvent(new Event('recentchange'));
  return key;
}
