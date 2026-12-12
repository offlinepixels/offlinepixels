// Packs PNG images into one .ico file (modern ICO allows PNG data inside each entry).
export async function buildIco(pngs) {
  const datas = await Promise.all(pngs.map(p => p.blob.arrayBuffer()));
  const head = new DataView(new ArrayBuffer(6 + 16 * pngs.length));
  head.setUint16(2, 1, true); head.setUint16(4, pngs.length, true);
  let offset = head.byteLength;
  pngs.forEach((p, i) => {
    const o = 6 + 16 * i, size = p.size >= 256 ? 0 : p.size;
    head.setUint8(o, size); head.setUint8(o + 1, size);
    head.setUint16(o + 4, 1, true); head.setUint16(o + 6, 32, true);
    head.setUint32(o + 8, datas[i].byteLength, true); head.setUint32(o + 12, offset, true);
    offset += datas[i].byteLength;
  });
  return new Blob([head.buffer, ...datas], { type: 'image/x-icon' });
}
