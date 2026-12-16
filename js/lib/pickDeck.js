// Lets the picked-images list switch between a grid and a deck of big cards; the deck is the default for many images. Cards move with the buttons, the arrow keys, or a swipe.
import { track } from './track.js';
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

export function pickDeck(ul) {
  let at = 0;
  const grid = el('button', { type: 'button', textContent: 'Grid' }), cards = el('button', { type: 'button', textContent: 'Cards' });
  const bar = el('div', { className: 'pickbar', hidden: true }, el('span', { textContent: 'Show as' }), grid, cards);
  const prev = el('button', { type: 'button', className: 'decknext', textContent: '‹', ariaLabel: 'Previous image' });
  const next = el('button', { type: 'button', className: 'decknext', textContent: '›', ariaLabel: 'Next image' });
  const count = el('span', { className: 'deckcount' });
  const nav = el('div', { className: 'decknav', hidden: true }, prev, count, next);
  ul.before(bar); ul.after(nav);
  ul.tabIndex = -1;
  const items = () => [...ul.children];
  const isDeck = () => ul.classList.contains('deck');
  // Places each card: the current one on top, the next two peeking out behind it, the rest hidden.
  const place = () => {
    const list = items(), n = list.length;
    list.forEach((li, i) => {
      const pos = (i - at + n) % n;
      li.dataset.pos = pos < 3 ? pos : 'far';
      li.setAttribute('aria-hidden', pos !== 0 && isDeck());
    });
    count.textContent = `${at + 1} of ${n}`;
  };
  const go = (step, how) => {
    if (how) track('deck_move', { how });
    const n = items().length; if (!n) return; at = (at + step + n) % n; place(); };
  const show = mode => {
    const many = items().length > 1;
    ul.classList.toggle('deck', mode === 'cards' && many);
    bar.hidden = !many; nav.hidden = !(mode === 'cards' && many);
    grid.setAttribute('aria-pressed', mode !== 'cards'); cards.setAttribute('aria-pressed', mode === 'cards');
    if (mode === 'cards') { ul.tabIndex = 0; place(); } else { ul.tabIndex = -1; for (const li of items()) li.removeAttribute('aria-hidden'); }
  };
  const choose = mode => { localStorage.setItem('pickView', mode); show(mode); track('pick_view', { view: mode, images: items().length }); };
  grid.onclick = () => choose('grid');
  cards.onclick = () => choose('cards');
  prev.onclick = () => go(-1, 'button');
  next.onclick = () => go(1, 'button');
  ul.addEventListener('keydown', e => { if (!isDeck()) return; if (e.key === 'ArrowRight') { go(1, 'key'); e.preventDefault(); } if (e.key === 'ArrowLeft') { go(-1, 'key'); e.preventDefault(); } });
  // Swipe: the top card follows the finger and flies off when let go far enough.
  let drag = null;
  ul.addEventListener('pointerdown', e => {
    const li = e.target.closest('li');
    if (!isDeck() || !li || li.dataset.pos !== '0' || e.target.closest('input, button, a')) return;
    drag = { li, x: e.clientX, dx: 0 }; li.classList.add('dragging'); li.setPointerCapture(e.pointerId);
  });
  ul.addEventListener('pointermove', e => {
    if (!drag) return;
    drag.dx = e.clientX - drag.x;
    drag.li.style.translate = `${drag.dx}px 0`; drag.li.style.rotate = `${drag.dx / 25}deg`;
  });
  const end = () => {
    if (!drag) return;
    const { li, dx } = drag; drag = null; li.classList.remove('dragging');
    if (Math.abs(dx) > 70) {
      li.style.translate = `${Math.sign(dx) * 120}% 0`; li.style.opacity = '0';
      setTimeout(() => { li.style.translate = li.style.rotate = li.style.opacity = ''; go(dx < 0 ? 1 : -1, 'swipe'); }, 220);
    } else li.style.translate = li.style.rotate = '';
  };
  ul.addEventListener('pointerup', end); ul.addEventListener('pointercancel', end);
  return {
    // New picks: start at the first card; many images open as cards unless the person chose otherwise.
    update() { at = 0; show(localStorage.getItem('pickView') || (items().length >= 6 ? 'cards' : 'grid')); },
  };
}
