// Adds an image as a PDF page. Non-PNG images are redrawn through canvas so phone photos stay upright. With jpg ({ quality, dpi }), every image is stored as JPG and shrunk to the sharpness it needs for the space it fills on the page, for a smaller PDF.
import { loadImage } from './loadImage.js';
import { imageToBlob } from './imageToBlob.js';

const SIZES = { a4: [595.28, 841.89], letter: [612, 792] }, MARGIN = 36;

// Where the picture goes: its own size (at 96 pixels per inch), or fitted inside A4 or Letter with a margin, turned to landscape for wide pictures.
function place(pxW, pxH, size) {
  const w = pxW * 0.75, h = pxH * 0.75;
  if (!SIZES[size]) return { page: [w, h], x: 0, y: 0, w, h };
  let [pw, ph] = SIZES[size];
  if (w > h) [pw, ph] = [ph, pw];
  const s = Math.min((pw - 2 * MARGIN) / w, (ph - 2 * MARGIN) / h);
  return { page: [pw, ph], x: (pw - w * s) / 2, y: (ph - h * s) / 2, w: w * s, h: h * s };
}

export async function addImagePage(doc, file, size, jpg) {
  let im;
  if (jpg) {
    const img = await loadImage(file), at = place(img.naturalWidth, img.naturalHeight, size);
    const k = Math.min(1, (at.w / 72 * jpg.dpi) / img.naturalWidth); // no more pixels than the page can show at this DPI
    im = await doc.embedJpg(await (await imageToBlob(img, 'image/jpeg', jpg.quality, Math.max(1, Math.round(img.naturalWidth * k)), Math.max(1, Math.round(img.naturalHeight * k)))).arrayBuffer());
    doc.addPage(at.page).drawImage(im, { x: at.x, y: at.y, width: at.w, height: at.h });
    return;
  }
  im = file.type === 'image/png'
    ? await doc.embedPng(await file.arrayBuffer())
    : await doc.embedJpg(await (await imageToBlob(await loadImage(file), 'image/jpeg', 0.92)).arrayBuffer());
  const at = place(im.width, im.height, size);
  doc.addPage(at.page).drawImage(im, { x: at.x, y: at.y, width: at.w, height: at.h });
}
