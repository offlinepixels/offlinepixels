// The shared part of every tool's sw.js: lets that one page open without internet. The sw.js sets TOOL (the folder name) first.
// With a connection the newest files always win; the copies kept here are used when there is none, or when it is too slow to answer.
const CACHE = TOOL + '-1', PAGE = `/${TOOL}/`, PATIENCE = 4000;
const fromCopies = new Set();   // open pages that started from the copies: they get all their files from there, so versions never mix

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll([PAGE, PAGE + 'app.webmanifest', PAGE + 'icon-192.png'])));
});
// Only this tool's own older copies are cleared: every tool on the site shares one list of caches
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const name of await caches.keys()) if (name.startsWith(TOOL + '-') && name !== CACHE) await caches.delete(name);
  await self.clients.claim();
})()));

// The first visit loads before this file is in charge, so the page sends the list of what it loaded
self.addEventListener('message', e => {
  if (!Array.isArray(e.data?.keep)) return;
  e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(e.data.keep.map(async path => {
    const res = await fetch(path);
    if (res.ok) await c.put(new URL(path, location.origin).pathname, res);   // kept without the ?v=N, so any version finds it
  }))));
});

// Kept by path alone, so a link with extras after the ? opens too
async function answer(e, path, opening) {
  const cache = await caches.open(CACHE), copy = await cache.match(path);
  if (copy && !opening && fromCopies.has(e.clientId)) return copy;
  // The page itself is always checked with the server, so an update shows on the next opening
  const fresh = (opening ? fetch(e.request.url, { cache: 'no-cache' }) : fetch(e.request)).then(res => {
    if (res.ok && res.type === 'basic') e.waitUntil(cache.put(path, res.clone()));
    return res;
  });
  if (!copy) return fresh;
  const useCopy = () => { if (opening) fromCopies.add(e.resultingClientId); return copy; };
  let timer;
  const slow = new Promise(resolve => { timer = setTimeout(() => resolve(null), PATIENCE); });
  try {
    const res = await Promise.race([fresh, slow]);
    return res && res.status < 500 ? res : useCopy();
  } catch { return useCopy(); } finally { clearTimeout(timer); fresh.catch(() => {}); }
}
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url), opening = e.request.mode === 'navigate';
  if (e.request.method !== 'GET' || url.origin !== location.origin || (opening && url.pathname !== PAGE)) return;
  e.respondWith(answer(e, url.pathname, opening));
});
