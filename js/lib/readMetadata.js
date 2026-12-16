// Lists the hidden details inside an image file (EXIF camera, date and GPS, PNG text notes, XMP, color profile, comments) so people can see what a photo gives away before they share it.
import { readExif } from './readExif.js';

const ascii = (u8, from, len) => String.fromCharCode(...u8.subarray(from, from + len));
// EXIF blocks start with a TIFF header: "II*\0" or "MM\0*".
const isTiff = (u8, at) => (u8[at] === 0x49 && u8[at + 1] === 0x49 && u8[at + 2] === 42) || (u8[at] === 0x4d && u8[at + 1] === 0x4d && u8[at + 3] === 42);

export async function readMetadata(file) {
  const buf = await file.arrayBuffer(), u8 = new Uint8Array(buf), view = new DataView(buf), rows = [];
  let seenExif = false;
  const exifAt = at => { try { rows.push(...readExif(view, at)); } catch { rows.push({ label: 'Camera data (EXIF)', value: 'present, could not be read in full', risk: 'medium' }); } };
  const xmp = text => {
    rows.push({ label: 'XMP details', value: 'present (edit history and descriptive notes)', risk: 'low' });
    const pick = (re, label, risk) => { const m = text.match(re); if (m) rows.push({ label, value: m[1].replace(/<[^>]+>/g, ' ').trim().slice(0, 120), risk }); };
    pick(/CreatorTool[="> ]+([^"<]+)/, 'Made with', 'low');
    pick(/<dc:creator>([\s\S]*?)<\/dc:creator>/, 'Creator', 'high');
    pick(/<photoshop:City>([^<]+)/, 'City', 'high');
  };
  if (u8[0] === 0xff && u8[1] === 0xd8) {
    // JPG: walk the segments before the picture data.
    for (let p = 2; p + 4 < u8.length && u8[p] === 0xff;) {
      const m = u8[p + 1], len = view.getUint16(p + 2);
      if (m === 0xda || m === 0xd9) break;
      const at = p + 4;
      if (m === 0xe1 && ascii(u8, at, 6) === 'Exif\0\0') { if (!seenExif) exifAt(at + 6); seenExif = true; }
      else if (m === 0xe1 && ascii(u8, at, 28) === 'http://ns.adobe.com/xap/1.0/') xmp(new TextDecoder().decode(u8.subarray(at, p + 2 + len)));
      else if (m === 0xe2 && ascii(u8, at, 11) === 'ICC_PROFILE') rows.some(r => r.label === 'Color profile') || rows.push({ label: 'Color profile', value: 'present', risk: '' });
      else if (m === 0xed) rows.push({ label: 'Photoshop details', value: 'present (can hold captions, keywords, contact info)', risk: 'medium' });
      else if (m === 0xfe) rows.push({ label: 'Comment', value: new TextDecoder().decode(u8.subarray(at, p + 2 + len)).slice(0, 120), risk: 'medium' });
      p += 2 + len;
    }
  } else if (u8[0] === 0x89 && ascii(u8, 1, 3) === 'PNG') {
    // PNG: text notes, EXIF, color profile, time.
    for (let p = 8; p + 8 <= u8.length;) {
      const len = view.getUint32(p), type = ascii(u8, p + 4, 4), at = p + 8;
      if (type === 'IEND') break;
      if (type === 'tEXt') { const z = u8.indexOf(0, at); rows.push({ label: ascii(u8, at, z - at), value: new TextDecoder('latin1').decode(u8.subarray(z + 1, at + len)).slice(0, 120), risk: 'medium' }); }
      else if (type === 'iTXt') { const z = u8.indexOf(0, at), key = ascii(u8, at, z - at); key === 'XML:com.adobe.xmp' ? xmp(new TextDecoder().decode(u8.subarray(at, at + len))) : rows.push({ label: key, value: 'text note', risk: 'medium' }); }
      else if (type === 'zTXt') { const z = u8.indexOf(0, at); rows.push({ label: ascii(u8, at, z - at), value: 'compressed text note', risk: 'medium' }); }
      else if (type === 'eXIf') exifAt(at);
      else if (type === 'iCCP') rows.push({ label: 'Color profile', value: 'present', risk: '' });
      else if (type === 'tIME') rows.push({ label: 'Last changed', value: `${view.getUint16(at)}-${String(u8[at + 2]).padStart(2, '0')}-${String(u8[at + 3]).padStart(2, '0')}`, risk: 'medium' });
      p += 12 + len;
    }
  } else if (ascii(u8, 0, 4) === 'RIFF' && ascii(u8, 8, 4) === 'WEBP') {
    for (let p = 12; p + 8 <= u8.length;) {
      const type = ascii(u8, p, 4), len = view.getUint32(p + 4, true), at = p + 8;
      if (type === 'EXIF') exifAt(ascii(u8, at, 6) === 'Exif\0\0' ? at + 6 : at);
      else if (type === 'XMP ') xmp(new TextDecoder().decode(u8.subarray(at, at + len)));
      else if (type === 'ICCP') rows.push({ label: 'Color profile', value: 'present', risk: '' });
      p += 8 + len + (len & 1);
    }
  } else {
    // HEIC and others: find the EXIF block by its marker.
    for (let i = 0; i + 10 < u8.length; i++) if (u8[i] === 0x45 && ascii(u8, i, 6) === 'Exif\0\0' && isTiff(u8, i + 6)) { exifAt(i + 6); break; }
  }
  return rows;
}
