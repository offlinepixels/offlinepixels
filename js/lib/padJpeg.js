// Makes a JPG file reach a minimum size by adding empty comment blocks after its start marker; the picture itself does not change. Forms that ask for at least 10 or 20 KB reject a small, clean file otherwise.
export async function padJpeg(blob, target) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let need = target - bytes.length;
  if (need <= 0) return blob;
  const parts = [bytes.subarray(0, 2)];
  while (need > 0) {
    const body = Math.min(65533, Math.max(1, need - 4)), seg = new Uint8Array(body + 4);
    seg[0] = 0xff; seg[1] = 0xfe; seg[2] = (body + 2) >> 8; seg[3] = (body + 2) & 255; // a COM block: marker, length, then spaces
    seg.fill(32, 4);
    parts.push(seg); need -= seg.length;
  }
  parts.push(bytes.subarray(2));
  return new Blob(parts, { type: 'image/jpeg' });
}
