// Why: picked files and results come back after a reload, so every tool needs a plain way to drop them all and start again.
import { keepForTab } from './keepForTab.js';

export function addStartOver(input, out) {
  const btn = Object.assign(document.createElement('button'), { type: 'button', className: 'startover', textContent: 'Start over', title: 'Remove the picked files and the results of this visit. Your recent files stay until you delete them.' });
  (input.closest('label') || input).after(btn);
  const update = () => { btn.hidden = !input.files.length && !out?.querySelector('li, a[download]') && !document.querySelector('ol#list li'); };
  // Deleting the kept picks and reloading resets every tool the same way, previews and all.
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    await keepForTab('page', []).catch(() => {});
    location.reload();
  });
  input.addEventListener('change', update);
  if (out) new MutationObserver(update).observe(out, { childList: true });
  const list = document.querySelector('ol#list');
  if (list) new MutationObserver(update).observe(list, { childList: true });
  update();
}
