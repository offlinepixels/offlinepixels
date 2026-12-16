// Reads the print resolution an image already carries (JPG EXIF or JFIF header, PNG pHYs chunk), or null when none is stored.
export function readDpi(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes[0] === 0x89 && bytes[1] === 0x50) {
    for (let at = 8; at + 12 <= bytes.length;) {
      const size = view.getUint32(at), name = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
      if (name === 'pHYs' && size >= 9) return bytes[at + 16] === 1 ? Math.round(view.getUint32(at + 8) * 0.0254) : null;
      if (name === 'IDAT' || name === 'IEND') return null;
      at += 12 + size;
    }
    return null;
  }
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let jfif = null, exif = null;
  for (let at = 2; at + 4 < bytes.length && bytes[at] === 0xff && bytes[at + 1] !== 0xda;) {
    const marker = bytes[at + 1], size = view.getUint16(at + 2);
    if (marker === 0xe0 && String.fromCharCode(...bytes.subarray(at + 4, at + 8)) === 'JFIF') {
      const unit = bytes[at + 11], x = view.getUint16(at + 12);
      if (x && unit === 1) jfif = x; else if (x && unit === 2) jfif = Math.round(x * 2.54);
    }
    if (marker === 0xe1 && exif === null && String.fromCharCode(...bytes.subarray(at + 4, at + 8)) === 'Exif') {
      try {
        const tiff = at + 10, little = view.getUint16(tiff) === 0x4949, ifd = tiff + view.getUint32(tiff + 4, little);
        let res = null, unit = 2;
        for (let i = 0, n = view.getUint16(ifd, little); i < n; i++) {
          const e = ifd + 2 + i * 12, tag = view.getUint16(e, little);
          if (tag === 0x011a) { const v = tiff + view.getUint32(e + 8, little), d = view.getUint32(v + 4, little); if (d) res = view.getUint32(v, little) / d; }
          if (tag === 0x0128) unit = view.getUint16(e + 8, little);
        }
        if (res) exif = Math.round(unit === 3 ? res * 2.54 : res);
      } catch { /* a damaged EXIF block is ignored */ }
    }
    at += 2 + size;
  }
  // Many apps read EXIF first, so it wins when both are there.
  return exif || jfif || null;
}
