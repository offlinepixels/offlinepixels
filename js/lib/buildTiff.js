// Writes three tag lists (main, camera settings, GPS) back into an EXIF (TIFF-format) block; the small preview image and camera maker notes are left out.
const SIZE = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };

function encode({ type, value }) {
  if (type === 2) { const t = new TextEncoder().encode(value); const b = new Uint8Array(t.length + 1); b.set(t); return { bytes: b, count: b.length }; }
  if (type === 1 || type === 7) return { bytes: value, count: value.length };
  const b = new Uint8Array(value.length * SIZE[type]), v = new DataView(b.buffer);
  value.forEach((x, i) => {
    const o = i * SIZE[type];
    if (type === 3) v.setUint16(o, x); else if (type === 4) v.setUint32(o, x); else if (type === 9) v.setInt32(o, x);
    else if (type === 5) { v.setUint32(o, x[0]); v.setUint32(o + 4, x[1]); } else if (type === 10) { v.setInt32(o, x[0]); v.setInt32(o + 4, x[1]); }
  });
  return { bytes: b, count: value.length };
}

export function buildTiff({ ifd0, exif, gps }) {
  const main = new Map([...ifd0].filter(([t]) => t !== 0x927C));
  const cam = new Map([...exif].filter(([t]) => t !== 0x927C));
  const lists = [main, cam, gps].map(m => [...m].map(([tag, v]) => ({ tag, type: v.type, ...encode(v) })));
  if (cam.size) lists[0].push({ tag: 0x8769, type: 4, count: 1, ptr: 1 });
  if (gps.size) lists[0].push({ tag: 0x8825, type: 4, count: 1, ptr: 2 });
  // Lay out each list and its long values one after another, then write.
  const at = [], dataAt = [];
  let pos = 8;
  lists.forEach((list, i) => {
    list.sort((a, b) => a.tag - b.tag);
    if (i && !list.length) return;
    at[i] = pos; pos += 2 + list.length * 12 + 4; dataAt[i] = pos;
    for (const e of list) if (e.bytes && e.bytes.length > 4) pos += e.bytes.length + (e.bytes.length & 1);
  });
  const out = new Uint8Array(pos), v = new DataView(out.buffer);
  out.set([0x4d, 0x4d, 0, 42]); v.setUint32(4, 8);
  lists.forEach((list, i) => {
    if (at[i] == null) return;
    let p = at[i], d = dataAt[i];
    v.setUint16(p, list.length); p += 2;
    for (const e of list) {
      v.setUint16(p, e.tag); v.setUint16(p + 2, e.type); v.setUint32(p + 4, e.count);
      if (e.ptr) v.setUint32(p + 8, at[e.ptr]);
      else if (e.bytes.length > 4) { v.setUint32(p + 8, d); out.set(e.bytes, d); d += e.bytes.length + (e.bytes.length & 1); }
      else out.set(e.bytes, p + 8);
      p += 12;
    }
    v.setUint32(p, 0);
  });
  return out;
}
