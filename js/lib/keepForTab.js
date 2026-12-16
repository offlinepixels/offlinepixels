// Why: a reload should not lose a visitor's work, so picked files and finished results are parked in this browser, for this tab only. An empty list clears them.
import { openHandoffStore } from './openHandoffStore.js';
import { tabId } from './tabId.js';

export async function keepForTab(kind, items) {
  const store = await openHandoffStore('readwrite'), key = `${kind}:${location.pathname}`;
  if (items.length) store.put({ items: [...items], at: Date.now(), tab: tabId() }, key); else store.delete(key);
  return new Promise((done, fail) => { store.transaction.oncomplete = () => done(); store.transaction.onerror = () => fail(store.transaction.error); });
}
