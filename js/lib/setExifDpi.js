// Updates the resolution stored in a JPG's EXIF block when it has one, because some apps read that before the JFIF header.
export function setExifDpi(bytes, dpi) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let at = 2;
  while (at + 4 < bytes.length && bytes[at] === 0xff && bytes[at + 1] !== 0xda) {
    const size = view.getUint16(at + 2);
    if (bytes[at + 1] === 0xe1 && String.fromCharCode(...bytes.subarray(at + 4, at + 8)) === 'Exif') {
      const tiff = at + 10, little = view.getUint16(tiff) === 0x4949;
      const ifd = tiff + view.getUint32(tiff + 4, little), count = view.getUint16(ifd, little);
      for (let i = 0; i < count; i++) {
        const entry = ifd + 2 + i * 12, tag = view.getUint16(entry, little);
        if (tag === 0x011a || tag === 0x011b) { // XResolution, YResolution: a fraction stored elsewhere in the block
          const value = tiff + view.getUint32(entry + 8, little);
          if (value + 8 > at + 2 + size) continue;
          view.setUint32(value, dpi, little); view.setUint32(value + 4, 1, little);
        }
        if (tag === 0x0128) view.setUint16(entry + 8, 2, little); // ResolutionUnit: inches
      }
      return;
    }
    at += 2 + size;
  }
}
