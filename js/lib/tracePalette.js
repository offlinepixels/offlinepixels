// Picks the starting colors for tracing a picture into SVG. The tracer on its own samples a fixed grid of spots, so a picture on a big white page gets mostly whites and loses small but clearly different colors (black eyes, orange ears). Here big areas still win, but a color far from every one chosen so far gets a slot even when it covers little of the picture.
export function tracePalette(image, count) {
  const d = image.data, bins = new Map();
  let total = 0, clear = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 128) { clear++; continue; }
    const k = (d[i] >> 3) << 10 | (d[i + 1] >> 3) << 5 | d[i + 2] >> 3; // 32 shades per channel
    let b = bins.get(k);
    if (!b) bins.set(k, b = { r: 0, g: 0, b: 0, n: 0 });
    b.r += d[i]; b.g += d[i + 1]; b.b += d[i + 2]; b.n++; total++;
  }
  // Ignore stray shades (noise and edge blends), then use each shade's average color.
  const floor = Math.max(2, total * 0.00005);
  const shades = [...bins.values()].filter(b => b.n >= floor).map(b => ({ r: b.r / b.n, g: b.g / b.n, b: b.b / b.n, n: b.n, near: Infinity }));
  const pal = clear ? [{ r: 0, g: 0, b: 0, a: 0 }] : [];
  const pick = s => { pal.push({ r: Math.round(s.r), g: Math.round(s.g), b: Math.round(s.b), a: 255 }); for (const x of shades) x.near = Math.min(x.near, Math.abs(x.r - s.r) + Math.abs(x.g - s.g) + Math.abs(x.b - s.b)); };
  if (shades.length) pick(shades.reduce((a, b) => (b.n > a.n ? b : a)));
  // Each next color: far from the chosen ones, helped a little by how much of the picture it covers.
  while (pal.length < count) {
    let best = null, top = 0;
    for (const s of shades) { const score = s.near * Math.pow(s.n, 0.25); if (score > top) { top = score; best = s; } }
    if (!best || best.near < 3) break;
    pick(best);
  }
  return pal.length ? pal : [{ r: 0, g: 0, b: 0, a: 255 }, { r: 255, g: 255, b: 255, a: 255 }];
}
