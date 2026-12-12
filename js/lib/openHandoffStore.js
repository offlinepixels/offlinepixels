// Why: the home page hands picked files to a tool page through the browser's own storage, and both sides open it the same way.
export function openHandoffStore(mode) {
  return new Promise((done, fail) => {
    const open = indexedDB.open('handoff', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('files');
    open.onerror = () => fail(open.error);
    open.onsuccess = () => done(open.result.transaction('files', mode).objectStore('files'));
  });
}
