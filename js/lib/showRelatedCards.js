// Turns the plain Related tools links into the same picture cards as the home page, copied from the home page itself so they never drift apart. The links stay if anything is missing.
import { playInView } from './playInView.js';

export async function showRelatedCards() {
  const list = document.querySelector('ul.related');
  if (!list) return;
  const html = await fetch('/').then(r => (r.ok ? r.text() : ''), () => '');
  if (!html) return;
  const home = new DOMParser().parseFromString(html, 'text/html'), cards = [], icons = new Set();
  for (const a of list.querySelectorAll('a')) {
    const card = home.querySelector(`.grid a[href="${a.getAttribute('href')}"]`)?.closest('li');
    if (!card) return;
    const li = document.importNode(card, true);
    li.removeAttribute('data-k'); li.removeAttribute('data-for');
    for (const u of li.querySelectorAll('use')) icons.add(u.getAttribute('href'));
    cards.push(li);
  }
  // The card icons point into the home page's icon sprite, so copy the symbols they use.
  const sprite = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  sprite.setAttribute('aria-hidden', 'true'); sprite.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  for (const id of icons) { const s = home.querySelector(id); if (s) sprite.append(document.importNode(s, true)); }
  const grid = Object.assign(document.createElement('ul'), { className: 'grid relatedgrid' });
  grid.append(...cards);
  list.replaceWith(grid);
  document.body.append(sprite);
  playInView(grid);
}
