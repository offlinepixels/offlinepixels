// Why: lets a visitor try an image tool right away with the site's sample picture, when they have no file at hand.
import { setInputFiles } from './setInputFiles.js';

export function addExampleButton(input) {
  const accept = input.accept;
  if (accept && !/image\/(\*|jpeg)/.test(accept)) return;
  const btn = Object.assign(document.createElement('button'), { type: 'button', className: 'example', textContent: 'No file handy? Try the example picture' });
  btn.addEventListener('click', async () => {
    const blob = await (await fetch(new URL('../../img/sample.jpg', import.meta.url))).blob();
    setInputFiles(input, [new File([blob], 'example.jpg', { type: 'image/jpeg' })]);
  });
  input.closest('label').after(btn);
}
