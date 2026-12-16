// Writes a JPG or PNG back with new EXIF details and without the blocks marked for deletion; the picture data itself is copied byte for byte, so there is no quality loss.
import { buildTiff } from './buildTiff.js';
import { writeHeicMeta } from './writeHeicMeta.js';

const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
function pngChunk(type, data) {
  const out = new Uint8Array(12 + data.length), v = new DataView(out.buffer);
  v.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  let c = 0xffffffff;
  for (let i = 4; i < 8 + data.length; i++) c = CRC[(c ^ out[i]) & 255] ^ (c >>> 8);
  v.setUint32(8 + data.length, (c ^ 0xffffffff) >>> 0);
  return out;
}

export function writeImageMeta(meta, dropped) {
  const { u8, exif, blocks } = meta, has = exif.ifd0.size || exif.exif.size || exif.gps.size;
  const tiff = has ? buildTiff(exif) : null, parts = [];
  if (meta.kind === 'heic') return writeHeicMeta(meta, tiff, dropped);
  if (meta.kind === 'jpeg') {
    const app1 = tiff && (() => { const b = new Uint8Array(10 + tiff.length); b.set([0xff, 0xe1, (tiff.length + 8) >> 8, (tiff.length + 8) & 255, 69, 120, 105, 102, 0, 0]); b.set(tiff, 10); return b; })();
    if (app1 && app1.length > 65535) throw new Error('These details are too long to fit in a JPG');
    parts.push(u8.subarray(0, 2));
    let placed = !app1;
    for (const b of blocks) {
      // EXIF goes right after the JFIF header if there is one, otherwise first.
      if (!placed && b.marker !== 0xe0) { parts.push(app1); placed = true; }
      if (b.exif || dropped.has(b)) continue;
      parts.push(u8.subarray(b.start, b.end));
    }
    if (!placed) parts.push(app1);
    parts.push(u8.subarray(meta.bodyStart));
    return new Blob(parts, { type: 'image/jpeg' });
  }
  parts.push(u8.subarray(0, 8));
  let placed = !tiff;
  for (const b of blocks) {
    if (!placed && (b.type === 'IDAT' || b.type === 'IEND')) { parts.push(pngChunk('eXIf', tiff)); placed = true; }
    if (b.exif || dropped.has(b)) continue;
    parts.push(u8.subarray(b.start, b.end));
  }
  return new Blob(parts, { type: 'image/png' });
}
