// Why: the My files tab shows only when there are recent files, with their number, without loading the files themselves.
import { openHandoffStore } from './openHandoffStore.js';

export async function countRecent() {
  const store = await openHandoffStore('readonly');
  return new Promise((done, fail) => {
    const n = store.count(IDBKeyRange.bound('recent:', 'recent:￿'));
    n.onsuccess = () => done(n.result); n.onerror = () => fail(n.error);
  });
}
