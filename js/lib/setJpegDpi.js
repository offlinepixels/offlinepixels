// Writes the print resolution into a JPG header (JFIF density) without re-saving the picture, so the quality stays exactly the same.
import { setExifDpi } from './setExifDpi.js';

export function setJpegDpi(source, dpi) {
  const bytes = source.slice(); // work on a copy
  const density = [1, dpi >> 8, dpi & 255, dpi >> 8, dpi & 255]; // unit 1 means dots per inch
  try { setExifDpi(bytes, dpi); } catch { /* a damaged EXIF block is left as it is */ }
  const hasJfif = bytes[2] === 0xff && bytes[3] === 0xe0 && String.fromCharCode(...bytes.subarray(6, 10)) === 'JFIF';
  if (hasJfif) { bytes.set(density, 13); return new Blob([bytes], { type: 'image/jpeg' }); }
  const header = new Uint8Array([0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1, 1, ...density, 0, 0]);
  return new Blob([bytes.subarray(0, 2), header, bytes.subarray(2)], { type: 'image/jpeg' });
}
