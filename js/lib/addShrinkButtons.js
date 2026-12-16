// Puts a small "shrink" button on each text box once someone drags it taller, so one tap puts it back to its normal size.
import { track } from './track.js';

export function addShrinkButtons(root = document) {
  for (const ta of root.querySelectorAll('textarea')) {
    const wrap = document.createElement('div');
    wrap.className = 'tawrap';
    ta.before(wrap); wrap.append(ta);
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'shrink'; btn.hidden = true;
    btn.title = btn.ariaLabel = 'Shrink back to normal size';
    btn.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/></svg>';
    wrap.append(btn);
    let base = 0;
    new ResizeObserver(() => {
      const h = ta.offsetHeight; if (!h) return;
      if (!ta.style.height) base = h;
      btn.hidden = !(ta.style.height && base && h > base + 4);
    }).observe(ta);
    btn.addEventListener('click', () => {
      ta.style.height = ''; ta.style.width = ''; btn.hidden = true;
      track('textbox_shrink');
    });
  }
}
