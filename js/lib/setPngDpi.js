// Writes the print resolution into a PNG (its pHYs chunk) without touching the pixels, so the quality stays exactly the same.
import { crc32 } from './crc32.js';

export function setPngDpi(bytes, dpi) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // Chunks are: 4 byte length, 4 byte name, data, 4 byte checksum. Keep all of them except an old pHYs.
  const kept = [bytes.subarray(0, 8)];
  let at = 8, afterHeader = 1;
  while (at + 12 <= bytes.length) {
    const size = view.getUint32(at), name = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
    if (name !== 'pHYs') kept.push(bytes.subarray(at, at + 12 + size));
    if (name === 'IHDR') afterHeader = kept.length;
    at += 12 + size;
  }
  const chunk = new Uint8Array(21), cv = new DataView(chunk.buffer);
  const perMetre = Math.round(dpi / 0.0254);
  cv.setUint32(0, 9); chunk.set([112, 72, 89, 115], 4); // "pHYs"
  cv.setUint32(8, perMetre); cv.setUint32(12, perMetre); chunk[16] = 1; // unit 1 means pixels per metre
  cv.setUint32(17, crc32(chunk.subarray(4, 17)));
  kept.splice(afterHeader, 0, chunk);
  return new Blob(kept, { type: 'image/png' });
}
