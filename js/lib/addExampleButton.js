// Why: lets a visitor try an image tool right away with the site's sample picture, when they have no file at hand.
import { setInputFiles } from './setInputFiles.js';
import { newCanvas } from './newCanvas.js';
import { canvasToBlob } from './canvasToBlob.js';

export function addExampleButton(input) {
  const accept = input.accept;
  if (accept && !/image\/(\*|jpeg)/.test(accept)) return;
  const btn = Object.assign(document.createElement('button'), { type: 'button', className: 'example', textContent: 'No file handy? Try the example picture' });
  btn.addEventListener('click', async () => {
    // Each tool page is tied to one sample picture (class w1 to w12 on <main>); use that one.
    const n = (document.querySelector('main').className.match(/\bw(\d+)\b/) || [0, 1])[1];
    // The pictures are stored as small WebP files; the example is handed to the tool as a JPG, the format every image tool accepts.
    const webp = await (await fetch(new URL(`../../img/sample-${n}.webp`, import.meta.url))).blob();
    const picture = await createImageBitmap(webp);
    const blob = await canvasToBlob(newCanvas(picture.width, picture.height, picture), 'image/jpeg', 0.9);
    setInputFiles(input, [new File([blob], 'example.jpg', { type: 'image/jpeg' })]);
  });
  input.closest('label').after(btn);
}
