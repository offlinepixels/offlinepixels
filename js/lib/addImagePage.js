// Adds an image as a PDF page. Non-PNG images are redrawn through canvas so phone photos stay upright.
import { loadImage } from './loadImage.js';
import { imageToBlob } from './imageToBlob.js';

const SIZES = { a4: [595.28, 841.89], letter: [612, 792] }, MARGIN = 36;

export async function addImagePage(doc, file, size) {
  const im = file.type === 'image/png'
    ? await doc.embedPng(await file.arrayBuffer())
    : await doc.embedJpg(await (await imageToBlob(await loadImage(file), 'image/jpeg', 0.92)).arrayBuffer());
  const w = im.width * 0.75, h = im.height * 0.75;
  if (!SIZES[size]) { doc.addPage([w, h]).drawImage(im, { x: 0, y: 0, width: w, height: h }); return; }
  let [pw, ph] = SIZES[size];
  if (w > h) [pw, ph] = [ph, pw];
  const s = Math.min((pw - 2 * MARGIN) / w, (ph - 2 * MARGIN) / h);
  doc.addPage([pw, ph]).drawImage(im, { x: (pw - w * s) / 2, y: (ph - h * s) / 2, width: w * s, height: h * s });
}
