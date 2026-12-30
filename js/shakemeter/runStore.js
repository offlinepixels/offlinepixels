// Saved measurements, kept only in this browser (localStorage shake-meter). Nothing is uploaded.
const KEY = 'shake-meter';

export function loadRuns() {
  try { const runs = JSON.parse(localStorage.getItem(KEY))?.runs; return Array.isArray(runs) ? runs : []; } catch { return []; }
}
// True when the browser really kept them
export function saveRuns(runs) {
  try { localStorage.setItem(KEY, JSON.stringify({ runs })); return true; } catch { return false; }
}
