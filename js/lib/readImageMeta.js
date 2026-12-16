// Splits a JPG or PNG into its EXIF details and its other hidden blocks (XMP, Photoshop notes, comments, text notes, color profile), so each can be kept, edited, or deleted and the file written back without touching the pixels.
import { parseTiff } from './parseTiff.js';
import { readHeicItems } from './readHeicItems.js';

const ascii = (u8, at, n) => String.fromCharCode(...u8.subarray(at, at + n));

export async function readImageMeta(file) {
  const u8 = new Uint8Array(await file.arrayBuffer()), view = new DataView(u8.buffer);
  const blocks = [], meta = { kind: null, u8, exif: null, blocks };
  const tiff = at => { try { meta.exif = parseTiff(view, at); } catch { meta.exif = null; } };
  if (u8[0] === 0xff && u8[1] === 0xd8) {
    meta.kind = 'jpeg';
    let p = 2;
    while (p + 4 < u8.length && u8[p] === 0xff) {
      const m = u8[p + 1], len = view.getUint16(p + 2), at = p + 4, end = p + 2 + len;
      if (m === 0xda) break;
      const b = { start: p, end, marker: m };
      // Apps read the first EXIF block; any later one is replaced too when saving.
      if (m === 0xe1 && ascii(u8, at, 6) === 'Exif\0\0') { b.exif = true; if (!meta.exif) tiff(at + 6); }
      else if (m === 0xe1 && ascii(u8, at, 28) === 'http://ns.adobe.com/xap/1.0/') Object.assign(b, { label: 'XMP details', value: 'edit history and descriptive notes', risk: 'low' });
      else if (m === 0xe2 && ascii(u8, at, 11) === 'ICC_PROFILE') Object.assign(b, { label: 'Color profile', value: 'keeps colors right, nothing about you', risk: '', group: 'icc' });
      else if (m === 0xed) Object.assign(b, { label: 'Photoshop details', value: 'can hold captions, keywords, contact info', risk: 'medium' });
      else if (m === 0xfe) Object.assign(b, { label: 'Comment', value: new TextDecoder().decode(u8.subarray(at, end)).slice(0, 120), risk: 'medium' });
      else if (m >= 0xe2 && m <= 0xef) Object.assign(b, { label: 'Other embedded data', value: 'extra blocks some cameras and apps add', risk: 'low', group: 'other' });
      blocks.push(b);
      p = end;
    }
    meta.bodyStart = p;
  } else if (u8[0] === 0x89 && ascii(u8, 1, 3) === 'PNG') {
    meta.kind = 'png';
    for (let p = 8; p + 12 <= u8.length;) {
      const len = view.getUint32(p), type = ascii(u8, p + 4, 4), at = p + 8, b = { start: p, end: p + 12 + len, type };
      const key = () => ascii(u8, at, u8.indexOf(0, at) - at);
      if (type === 'eXIf') { b.exif = true; if (!meta.exif) tiff(at); }
      else if (type === 'tEXt') Object.assign(b, { label: key(), value: new TextDecoder('latin1').decode(u8.subarray(u8.indexOf(0, at) + 1, at + len)).slice(0, 120), risk: 'medium' });
      else if (type === 'iTXt' || type === 'zTXt') Object.assign(b, { label: key() === 'XML:com.adobe.xmp' ? 'XMP details' : key(), value: key() === 'XML:com.adobe.xmp' ? 'edit history and descriptive notes' : 'text note', risk: 'medium' });
      else if (type === 'iCCP') Object.assign(b, { label: 'Color profile', value: 'keeps colors right, nothing about you', risk: '', group: 'icc' });
      else if (type === 'tIME') Object.assign(b, { label: 'Last changed', value: `${view.getUint16(at)}-${String(u8[at + 2]).padStart(2, '0')}-${String(u8[at + 3]).padStart(2, '0')}`, risk: 'medium' });
      blocks.push(b);
      p = b.end;
      if (type === 'IEND') break;
    }
  } else if (ascii(u8, 4, 4) === 'ftyp' && /hei|mif1|msf1|hevx|avif/.test(ascii(u8, 8, 4))) {
    // HEIC: EXIF and XMP are separate items; their bytes can be rewritten in place or moved to the end of the file.
    const items = readHeicItems(u8);
    if (items?.exif && !items.exif.locked) {
      meta.kind = 'heic'; meta.heic = items;
      const at = items.exif.start, skip = view.getUint32(at);
      tiff(at + 4 + skip);
      if (items.xmp && !items.xmp.locked) blocks.push({ heicXmp: items.xmp, label: 'XMP details', value: 'edit history and descriptive notes', risk: 'low' });
    }
  }
  // Files with no EXIF yet get an empty one, so details can be added.
  if (meta.kind && !meta.exif) meta.exif = { ifd0: new Map(), exif: new Map(), gps: new Map(), thumb: false, fresh: true };
  return meta;
}
