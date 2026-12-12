// Why: lets a visitor try an image tool right away with the site's sample picture, when they have no file at hand.
import { setInputFiles } from './setInputFiles.js';

export function addExampleButton(input) {
  const accept = input.accept;
  if (accept && !/image\/(\*|jpeg)/.test(accept)) return;
  const btn = Object.assign(document.createElement('button'), { type: 'button', className: 'example', textContent: 'No file handy? Try the example picture' });
  btn.addEventListener('click', async () => {
    // Each tool page is tied to one sample picture (class w1 to w12 on <main>); use that one.
    const n = (document.querySelector('main').className.match(/\bw(\d+)\b/) || [0, 1])[1];
    const blob = await (await fetch(new URL(`../../img/sample-${n}.jpg`, import.meta.url))).blob();
    setInputFiles(input, [new File([blob], 'example.jpg', { type: 'image/jpeg' })]);
  });
  input.closest('label').after(btn);
}
