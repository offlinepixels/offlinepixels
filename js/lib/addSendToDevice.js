// Why: lets a visitor move every finished file to a phone or another computer, straight from browser to browser, with no server in between.
import { startSend } from './startSend.js';

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

export function addSendToDevice(out) {
  const btn = el('button', { type: 'button', className: 'sendbtn' });
  btn.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/></svg>';
  btn.append(el('span', {}, el('strong', { textContent: 'Send to my phone' }), el('small', { textContent: 'Like AirDrop, for any phone or computer' })));
  const box = el('div', { className: 'sendbox', hidden: true });
  const wrap = el('div', { className: 'send', hidden: true }, btn, box);
  out.before(wrap);
  const links = () => [...out.querySelectorAll('a[download]')].filter(a => !a.closest('.ziprow') && a.href.startsWith('blob:'));
  const update = () => { wrap.hidden = !links().length; };
  new MutationObserver(update).observe(out, { childList: true, subtree: true });
  update();
  btn.addEventListener('click', async () => {
    const files = await Promise.all(links().map(async a => ({ name: a.download, blob: await (await fetch(a.href)).blob() })));
    startSend(box, files);
  });
}
