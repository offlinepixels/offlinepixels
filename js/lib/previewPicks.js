// Shows the images a user picked right under the file box, as a grid or as a deck of big cards to swipe through (buttons, arrow keys, or a finger), so they can see what they chose before running a tool.
import { formatBytes } from './formatBytes.js';
import { isHeic } from './isHeic.js';
import { decodeHeic } from './decodeHeic.js';
import { pickDeck } from './pickDeck.js';

export function previewPicks(input) {
  const ul = document.createElement('ul'); ul.className = 'picks';
  let queue = Promise.resolve();
  input.closest('label').after(ul);
  const deck = pickDeck(ul);
  const over = on => () => input.classList.toggle('over', on);
  input.addEventListener('dragenter', over(true));
  for (const e of ['dragleave', 'drop']) input.addEventListener(e, over(false));
  input.addEventListener('change', () => {
    ul.replaceChildren(...[...input.files].map(file => {
      const li = document.createElement('li'), img = new Image(), url = URL.createObjectURL(file);
      img.alt = ''; img.decoding = 'async';
      img.onload = () => URL.revokeObjectURL(url);
      const badge = () => img.replaceWith(Object.assign(document.createElement('span'), { className: 'badge', textContent: (file.name.split('.').pop() || 'file').slice(0, 5).toUpperCase() }));
      img.onerror = () => {
        URL.revokeObjectURL(url);
        if (!isHeic(file) || img.dataset.heic) return badge();
        img.dataset.heic = 1; img.classList.add('wait');
        queue = queue.then(() => decodeHeic(file)).then(b => { img.classList.remove('wait'); img.src = URL.createObjectURL(b); }, badge);
      };
      img.src = url;
      const name = Object.assign(document.createElement('span'), { className: 'name', textContent: file.name, title: file.name });
      li.append(img, name, formatBytes(file.size));
      return li;
    }));
    deck.update();
  });
}
