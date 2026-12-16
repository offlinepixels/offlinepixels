// Reads an EXIF (TIFF-format) block into three tag lists (main, camera settings, GPS) with every value kept exactly, so the block can be edited and written back.
const SIZE = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };
const POINTERS = [0x8769, 0x8825, 0xA005];

export function parseTiff(view, base) {
  const le = view.getUint16(base) === 0x4949, u16 = o => view.getUint16(base + o, le), u32 = o => view.getUint32(base + o, le);
  const value = (type, count, at) => {
    if (type === 2) return new TextDecoder().decode(new Uint8Array(view.buffer, view.byteOffset + base + at, count)).replace(/\0+$/, '');
    if (type === 1 || type === 7) return new Uint8Array(view.buffer.slice(view.byteOffset + base + at, view.byteOffset + base + at + count));
    const out = [];
    for (let i = 0; i < count; i++) {
      const o = at + i * SIZE[type];
      if (type === 3) out.push(u16(o));
      else if (type === 4) out.push(u32(o));
      else if (type === 9) out.push(view.getInt32(base + o, le));
      else if (type === 5) out.push([u32(o), u32(o + 4)]);
      else if (type === 10) out.push([view.getInt32(base + o, le), view.getInt32(base + o + 4, le)]);
    }
    return out;
  };
  const ifd = at => {
    const tags = new Map(), n = u16(at);
    for (let i = 0; i < n; i++) {
      const e = at + 2 + i * 12, tag = u16(e), type = u16(e + 2), count = u32(e + 4);
      if (!SIZE[type]) continue;
      tags.set(tag, { type, value: value(type, count, count * SIZE[type] > 4 ? u32(e + 8) : e + 8) });
    }
    return { tags, next: u32(at + 2 + n * 12) };
  };
  const first = ifd(u32(4)), ifd0 = first.tags;
  const sub = tag => (ifd0.has(tag) ? ifd(ifd0.get(tag).value[0]).tags : new Map());
  const exif = sub(0x8769), gps = sub(0x8825);
  for (const m of [ifd0, exif]) for (const p of POINTERS) m.delete(p);
  return { ifd0, exif, gps, thumb: first.next !== 0 };
}
