// Makes a tool with its own sw.js open without internet from the second visit on, and work as a home screen app.
// ready: a promise for files the tool fetches by itself; also: paths loaded only later (an audio worklet), kept from the start.
import { keepOwnerLink } from './keepOwnerLink.js';

export function worksOffline(page, { ready, also = [] } = {}) {
  keepOwnerLink();
  if (!('serviceWorker' in navigator)) return;
  const first = !navigator.serviceWorker.controller;
  const loaded = new Promise(resolve => { if (document.readyState === 'complete') resolve(); else addEventListener('load', resolve); });
  // updateViaCache: a change in the shared worker file is noticed at once, not when the browser's own copy runs out
  const worker = navigator.serviceWorker.register(page + 'sw.js', { updateViaCache: 'none' }).then(() => navigator.serviceWorker.ready);
  Promise.all([worker, ready, loaded]).then(([registration]) => {
    if (!first && !also.length) return;
    // The first visit loads before the worker is in charge, so it is told what was loaded
    const files = first ? performance.getEntriesByType('resource').map(entry => new URL(entry.name)).filter(url => url.origin === location.origin) : [];
    registration.active.postMessage({ keep: [...new Set([...files.map(url => url.pathname + (url.searchParams.has('v') ? url.search : '')), ...also])] });
  }).catch(() => {});   // private windows may refuse; the page works as before
}
