// Why: one recent file as a row (thumbnail, editable name, details, Download, a countdown to its automatic delete, and a delete button), shared by the tool pages and the My files sheet.
import { resultItem } from './resultItem.js';
import { deleteRecent } from './deleteRecent.js';

const ago = t => {
  const m = Math.round((Date.now() - t) / 60000);
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`;
};
const pad = (n, w = 2) => String(n).padStart(w, '0');
const left = ms => {
  ms = Math.max(0, Math.floor(ms));
  const d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, m = Math.floor(ms / 6e4) % 60, s = Math.floor(ms / 1000) % 60;
  return `${d ? d + 'd ' : ''}${pad(h)}h ${pad(m)}m ${pad(s)}s`;
};

// onGone runs after the row leaves, deleted by hand or by its timer. tick() refreshes the countdown; callers run it every second.
export function recentRow(r, onGone) {
  const li = document.createElement('li');
  resultItem(li, r.blob, r.name, `${r.detail ? r.detail + ', ' : ''}${ago(r.at)}`);
  const del = Object.assign(document.createElement('button'), { type: 'button', className: 'recentdel', textContent: '×', title: 'Delete this file' });
  del.setAttribute('aria-label', `Delete ${r.name}`);
  const gone = () => { li.remove(); onGone?.(); };
  del.onclick = async () => { await deleteRecent(r.key); gone(); };
  const exp = Object.assign(document.createElement('span'), { className: 'expiry' });
  const bar = document.createElement('i'), txt = document.createElement('span');
  exp.append(bar, txt);
  li.querySelector('.meta').append(exp);
  li.tick = () => {
    const ms = r.expires - Date.now();
    if (ms <= 0) { gone(); return; }
    txt.textContent = `Deletes itself in ${left(ms)}`;
    bar.style.setProperty('--left', `${(ms / (r.expires - r.at)) * 100}%`);
    exp.classList.toggle('soon', ms < 864e5);
  };
  li.tick();
  li.append(del);
  return li;
}
