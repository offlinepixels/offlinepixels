// Why: runs a 3x4 color matrix over every pixel of a canvas in place. Works in every browser, unlike the canvas filter property.
export function applyColorMatrix(canvas, m) {
  const ctx = canvas.getContext('2d'), data = ctx.getImageData(0, 0, canvas.width, canvas.height), p = data.data;
  for (let i = 0; i < p.length; i += 4) {
    const r = p[i], g = p[i + 1], b = p[i + 2];
    p[i] = m[0] * r + m[1] * g + m[2] * b + m[3]; // the array rounds and clamps to 0 to 255
    p[i + 1] = m[4] * r + m[5] * g + m[6] * b + m[7];
    p[i + 2] = m[8] * r + m[9] * g + m[10] * b + m[11];
  }
  ctx.putImageData(data, 0, 0);
  return canvas;
}
