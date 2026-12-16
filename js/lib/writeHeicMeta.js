// Rewrites the EXIF (and blanks the XMP) inside a HEIC file without touching the picture: in place when it fits, otherwise moved to a new block at the end with the index updated and the old copy zeroed, so nothing old lingers.
const EMPTY_TIFF = Uint8Array.of(0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 0, 0, 0, 0, 0);
const EMPTY_XMP = '<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?><x:xmpmeta xmlns:x="adobe:ns:meta/"/><?xpacket end="w"?>';

export function writeHeicMeta(meta, tiff, dropped) {
  const src = meta.u8, items = meta.heic, ex = items.exif;
  // A HEIC EXIF item starts with a 4-byte offset (6) and "Exif\0\0", then the TIFF block.
  const t = tiff || EMPTY_TIFF, payload = new Uint8Array(10 + t.length);
  payload.set([0, 0, 0, 6, 69, 120, 105, 102, 0, 0]); payload.set(t, 10);
  const fits = payload.length <= ex.length, tail = fits ? 0 : 8 + payload.length;
  const out = new Uint8Array(src.length + tail); out.set(src);
  const v = new DataView(out.buffer), put = (at, size, n) => (size === 8 ? v.setBigUint64(at, BigInt(n)) : v.setUint32(at, n));
  out.fill(0, ex.start, ex.start + ex.length);
  if (fits) out.set(payload, ex.start);
  else {
    const at = src.length;
    v.setUint32(at, 8 + payload.length); out.set([109, 100, 97, 116], at + 4); out.set(payload, at + 8);
    if (at + 8 - ex.base > 0xffffffff && ex.os < 8) throw new Error('This HEIC is too large to add details to');
    put(ex.offAt, ex.os, at + 8 - ex.base);
  }
  put(ex.lenAt, ex.ls, payload.length);
  // XMP: replaced by an empty packet padded with spaces, so its place and size stay valid.
  for (const b of dropped) if (b.heicXmp) {
    const x = b.heicXmp, blank = new TextEncoder().encode(EMPTY_XMP.padEnd(x.length, ' '));
    if (blank.length <= x.length) { out.fill(32, x.start, x.start + x.length); out.set(blank.subarray(0, x.length), x.start); }
  }
  return new Blob([out], { type: 'image/heic' });
}
