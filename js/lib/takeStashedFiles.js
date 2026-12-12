// Why: a tool page takes the files parked by the home page, then removes them so nothing lingers in browser storage.
import { openHandoffStore } from './openHandoffStore.js';

export async function takeStashedFiles() {
  const store = await openHandoffStore('readwrite');
  return new Promise((done, fail) => {
    const get = store.get('picked');
    get.onerror = () => fail(get.error);
    get.onsuccess = () => {
      store.delete('picked');
      const hit = get.result;
      done(hit && Date.now() - hit.at < 120000 ? hit.files : []);
    };
  });
}
