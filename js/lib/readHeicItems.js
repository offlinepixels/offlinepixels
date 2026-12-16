// Finds where a HEIC file keeps its EXIF and XMP items (and where the index that points at them sits), so their details can be read and rewritten without touching the picture.
const ascii = (u8, at, n) => String.fromCharCode(...u8.subarray(at, at + n));

export function readHeicItems(u8) {
  const view = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  const box = p => { let size = view.getUint32(p), h = 8; if (size === 1) { size = Number(view.getBigUint64(p + 8)); h = 16; } return { size: size || u8.length - p, type: ascii(u8, p + 4, 4), h }; };
  let meta;
  for (let p = 0; p + 8 <= u8.length;) { const b = box(p); if (b.type === 'meta') { meta = { start: p + b.h + 4, end: p + b.size }; break; } p += b.size; }
  if (!meta) return null;
  const types = new Map(), locs = new Map();
  for (let p = meta.start; p + 8 <= meta.end;) {
    const b = box(p), at = p + b.h;
    if (b.type === 'iinf') {
      const ver = u8[at], count = ver === 0 ? view.getUint16(at + 4) : view.getUint32(at + 4);
      for (let q = at + (ver === 0 ? 6 : 8), i = 0; i < count; i++) {
        const e = box(q), v = u8[q + e.h], idAt = q + e.h + 4, id = v < 3 ? view.getUint16(idAt) : view.getUint32(idAt), tAt = idAt + (v < 3 ? 2 : 4) + 2;
        let type = ascii(u8, tAt, 4);
        if (type === 'mime') { const s = tAt + 4, n0 = u8.indexOf(0, s), ct = u8.indexOf(0, n0 + 1); type = ascii(u8, n0 + 1, ct - n0 - 1).includes('rdf+xml') ? 'xmp' : 'mime'; }
        types.set(id, type);
        q += e.size;
      }
    } else if (b.type === 'iloc') {
      const ver = u8[at], os = u8[at + 4] >> 4, ls = u8[at + 4] & 15, bs = u8[at + 5] >> 4, is = ver ? u8[at + 5] & 15 : 0;
      const read = (o, n) => (n === 8 ? Number(view.getBigUint64(o)) : n === 4 ? view.getUint32(o) : n === 2 ? view.getUint16(o) : 0);
      let q = at + 6;
      const count = ver < 2 ? view.getUint16(q) : view.getUint32(q); q += ver < 2 ? 2 : 4;
      for (let i = 0; i < count; i++) {
        const id = ver < 2 ? view.getUint16(q) : view.getUint32(q); q += ver < 2 ? 2 : 4;
        const method = ver ? view.getUint16(q) & 15 : 0; if (ver) q += 2;
        q += 2; const base = read(q, bs); q += bs;
        const extents = view.getUint16(q); q += 2;
        const list = [];
        for (let k = 0; k < extents; k++) { q += is; const offAt = q, off = read(q, os); q += os; const lenAt = q, len = read(q, ls); q += ls; list.push({ offAt, off, lenAt, len }); }
        locs.set(id, { method, base, os, ls, extents: list });
      }
    }
    p += b.size;
  }
  // Only items stored as one plain piece of the file can be rewritten safely.
  const item = kind => {
    for (const [id, t] of types) if (t === kind) {
      const l = locs.get(id);
      if (!l || l.method !== 0 || l.extents.length !== 1 || l.os < 4 || l.ls < 4) return { id, locked: true };
      const e = l.extents[0];
      return { id, start: l.base + e.off, length: e.len, base: l.base, offAt: e.offAt, os: l.os, lenAt: e.lenAt, ls: l.ls };
    }
    return null;
  };
  return { exif: item('Exif'), xmp: item('xmp') };
}
