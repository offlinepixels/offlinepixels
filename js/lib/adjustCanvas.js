// Changes brightness, contrast, saturation, and warmth of a canvas pixel by pixel. Each setting runs from -100 to 100, and 0 leaves it alone. Warmth pushes colors toward orange (up) or blue (down).
export function adjustCanvas(canvas, { brightness = 0, contrast = 0, saturation = 0, warmth = 0 }) {
  if (!brightness && !contrast && !saturation && !warmth) return canvas;
  const ctx = canvas.getContext('2d'), data = ctx.getImageData(0, 0, canvas.width, canvas.height), p = data.data;
  const add = brightness * 1.275, gain = 1 + contrast / 100, color = 1 + saturation / 100, warm = [warmth * 0.3, warmth * 0.06, -warmth * 0.3];
  for (let i = 0; i < p.length; i += 4) {
    const gray = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
    for (let k = 0; k < 3; k++) p[i + k] = ((gray + (p[i + k] - gray) * color) - 128) * gain + 128 + add + warm[k]; // the array clamps to 0 to 255
  }
  ctx.putImageData(data, 0, 0);
  return canvas;
}
