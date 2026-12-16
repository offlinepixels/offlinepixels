// Why: quality and output format go back to their defaults on every visit. A lock next to each keeps the visitor's choice for this tool, in this browser, until they unlock it.
import { track } from './track.js';
const SHUT = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path class="shackle" d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
const OPEN = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path class="shackle" d="M8 11V8a4 4 0 0 1 7.5-2"/></svg>';

export function addLocks() {
  const fields = [...document.querySelectorAll('main.tool #format, main.tool #quality')].filter(el => el.type !== 'hidden'); // format first: changing it may reset quality. A fixed (hidden) format has nothing to lock.
  const restore = [];
  for (const el of fields) {
    const key = `lock:${location.pathname}:${el.id}`, what = el.id === 'quality' ? 'quality' : 'format';
    const btn = Object.assign(document.createElement('button'), { type: 'button', className: 'lockbtn' });
    const set = on => {
      el.dataset.locked = on ? '1' : '';
      btn.setAttribute('aria-pressed', on);
      btn.innerHTML = on ? SHUT : OPEN;
      btn.title = on ? `Locked: this ${what} stays next time. Tap to unlock.` : `Lock this ${what} so it stays next time`;
      btn.setAttribute('aria-label', on ? `Unlock ${what}` : `Lock ${what}`);
      if (on) localStorage.setItem(key, el.value); else localStorage.removeItem(key);
    };
    // A short pop and a label that fades, so a lock change is noticed.
    const msg = Object.assign(document.createElement('span'), { className: 'lockmsg' });
    msg.setAttribute('aria-live', 'polite');
    btn.onclick = () => {
      set(!el.dataset.locked);
      const on = !!el.dataset.locked;
      track('lock_toggle', { lock: el.id, on });
      btn.classList.remove('pop', 'unpop'); void btn.offsetWidth; btn.classList.add(on ? 'pop' : 'unpop');
      msg.textContent = on ? 'Locked' : 'Unlocked'; msg.classList.remove('show'); void msg.offsetWidth; msg.classList.add('show');
    };
    for (const ev of ['input', 'change']) el.addEventListener(ev, () => { if (el.dataset.locked) localStorage.setItem(key, el.value); });
    (el.nextElementSibling?.tagName === 'OUTPUT' ? el.nextElementSibling : el).after(btn, msg);
    const saved = localStorage.getItem(key);
    if (saved !== null && [...(el.options || [])].every(o => o.value !== saved) && el.tagName === 'SELECT') { set(false); continue; }
    if (saved !== null) { el.value = saved; el.dataset.locked = '1'; restore.push([el, () => set(true)]); } else set(false);
  }
  // Apply after every lock is known, so a locked quality survives a format change.
  for (const [el, done] of restore) { done(); el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); }
}
