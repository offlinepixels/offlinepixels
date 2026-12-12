// Writes a canvas as a 24-bit Windows BMP file (browsers cannot save BMP themselves).
export function encodeBmp(canvas) {
  const w = canvas.width, h = canvas.height, row = Math.ceil(w * 3 / 4) * 4, size = 54 + row * h;
  const px = canvas.getContext('2d').getImageData(0, 0, w, h).data, buf = new ArrayBuffer(size), v = new DataView(buf), b = new Uint8Array(buf);
  b[0] = 66; b[1] = 77; v.setUint32(2, size, true); v.setUint32(10, 54, true);
  v.setUint32(14, 40, true); v.setInt32(18, w, true); v.setInt32(22, h, true); v.setUint16(26, 1, true); v.setUint16(28, 24, true);
  v.setUint32(34, row * h, true); v.setInt32(38, 2835, true); v.setInt32(42, 2835, true);
  for (let y = 0; y < h; y++) {
    const o = 54 + (h - 1 - y) * row;
    for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; b[o + x * 3] = px[i + 2]; b[o + x * 3 + 1] = px[i + 1]; b[o + x * 3 + 2] = px[i]; }
  }
  return new Blob([buf], { type: 'image/bmp' });
}
