// Decodes a user-picked File into an <img> so canvas can redraw it in any format; iPhone HEIC photos are decoded first.
import { isHeic } from './isHeic.js';
import { decodeHeic } from './decodeHeic.js';

export async function loadImage(file) {
  const src = isHeic(file) ? await decodeHeic(file) : file;
  return new Promise((ok, fail) => {
    const url = URL.createObjectURL(src), img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); ok(img); };
    img.onerror = () => { URL.revokeObjectURL(url); fail(new Error(`Could not read ${file.name}`)); };
    img.src = url;
  });
}
