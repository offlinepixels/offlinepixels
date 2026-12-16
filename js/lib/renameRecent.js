// Why: a result renamed after it was saved should keep its new name in "Your recent files".
import { openHandoffStore } from './openHandoffStore.js';

export async function renameRecent(key, name) {
  const store = await openHandoffStore('readwrite');
  const get = store.get(key);
  get.onsuccess = () => { if (get.result) store.put({ ...get.result, name }, key); };
}
