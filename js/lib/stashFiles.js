// Why: parks the files picked on the home page in this browser, on this device, so the next page can take them. An empty list clears it.
import { openHandoffStore } from './openHandoffStore.js';

export async function stashFiles(files) {
  const store = await openHandoffStore('readwrite');
  if (files.length) store.put({ files, at: Date.now() }, 'picked'); else store.delete('picked');
  return new Promise((done, fail) => { store.transaction.oncomplete = () => done(); store.transaction.onerror = () => fail(store.transaction.error); });
}
