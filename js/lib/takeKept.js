// Why: after a reload, gives back what this tab kept on this page (picked files, results, or the quick convert sheet's files), and deletes anything kept more than 30 minutes ago.
import { openHandoffStore } from './openHandoffStore.js';
import { tabId } from './tabId.js';

const KEEP = 30 * 60 * 1000;

export async function takeKept(kind) {
  const store = await openHandoffStore('readwrite'), key = `${kind}:${location.pathname}`;
  let mine = [];
  return new Promise((done, fail) => {
    const walk = store.openCursor();
    walk.onerror = () => fail(walk.error);
    walk.onsuccess = () => {
      const c = walk.result;
      if (!c) return done(mine);
      const v = c.value;
      if (/^(page|out|quick):/.test(c.key) && Date.now() - v.at > KEEP) c.delete();
      else if (c.key === key && v.tab === tabId()) mine = v.items;
      c.continue();
    };
  });
}
