// Writes a canvas as the most compact exact PNG: a palette when it has 256 colors or fewer, no alpha channel when nothing is see-through, best row filters, strongest compression. The browser's own PNG is always full 32-bit, which can make a saved PNG much bigger than the one you opened.
import { zlibSync } from '../vendor/fflate.js';

const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
function chunk(type, data) {
  const out = new Uint8Array(12 + data.length), v = new DataView(out.buffer);
  v.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  let c = 0xffffffff;
  for (let i = 4; i < 8 + data.length; i++) c = CRC[(c ^ out[i]) & 255] ^ (c >>> 8);
  v.setUint32(8 + data.length, (c ^ 0xffffffff) >>> 0);
  return out;
}

export function encodePngSmall(canvas) {
  const w = canvas.width, h = canvas.height, px = canvas.getContext('2d').getImageData(0, 0, w, h).data;
  let opaque = true, many = false;
  const colors = new Map();
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] !== 255) opaque = false;
    if (!many) {
      const k = ((px[i] << 24) | (px[i + 1] << 16) | (px[i + 2] << 8) | px[i + 3]) >>> 0;
      if (!colors.has(k)) { if (colors.size === 256) many = true; else colors.set(k, 0); }
    }
  }
  let ihdrType, depth = 8, raw, plte = null, trns = null;
  if (!many) {
    // Palette: see-through colors first, so the transparency list stays short.
    const list = [...colors.keys()].sort((a, b) => ((a & 255) === 255) - ((b & 255) === 255));
    list.forEach((k, i) => colors.set(k, i));
    const n = list.length;
    depth = n <= 2 ? 1 : n <= 4 ? 2 : n <= 16 ? 4 : 8;
    plte = new Uint8Array(n * 3); const alphas = [];
    list.forEach((k, i) => { plte[i * 3] = k >>> 24; plte[i * 3 + 1] = (k >>> 16) & 255; plte[i * 3 + 2] = (k >>> 8) & 255; if ((k & 255) !== 255) alphas.push(k & 255); });
    if (alphas.length) trns = Uint8Array.from(alphas);
    const stride = Math.ceil(w * depth / 8), per = 8 / depth;
    raw = new Uint8Array((stride + 1) * h);
    for (let y = 0, p = 0; y < h; y++) {
      const row = y * (stride + 1) + 1;
      for (let x = 0; x < w; x++, p += 4) {
        const idx = colors.get(((px[p] << 24) | (px[p + 1] << 16) | (px[p + 2] << 8) | px[p + 3]) >>> 0);
        raw[row + ((x / per) | 0)] |= idx << ((per - 1 - (x % per)) * depth);
      }
    }
    ihdrType = 3;
  } else {
    // Truecolor: drop the alpha channel when every pixel is solid, and pick the best filter per row.
    const bpp = opaque ? 3 : 4, stride = w * bpp;
    ihdrType = opaque ? 2 : 6;
    const line = new Uint8Array(stride), prev = new Uint8Array(stride), tries = Array.from({ length: 5 }, () => new Uint8Array(stride));
    raw = new Uint8Array((stride + 1) * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0, p = y * w * 4, q = 0; x < w; x++, p += 4) { line[q++] = px[p]; line[q++] = px[p + 1]; line[q++] = px[p + 2]; if (bpp === 4) line[q++] = px[p + 3]; }
      let best = 0, bestSum = Infinity;
      for (let f = 0; f < 5; f++) {
        const t = tries[f]; let sum = 0;
        for (let i = 0; i < stride; i++) {
          const a = i >= bpp ? line[i - bpp] : 0, b = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
          let pred = 0;
          if (f === 1) pred = a; else if (f === 2) pred = b; else if (f === 3) pred = (a + b) >> 1;
          else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); pred = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
          const v = (line[i] - pred) & 255; t[i] = v; sum += v < 128 ? v : 256 - v;
          if (sum >= bestSum) break;
        }
        if (sum < bestSum) { bestSum = sum; best = f; }
      }
      raw[y * (stride + 1)] = best; raw.set(tries[best], y * (stride + 1) + 1);
      prev.set(line);
    }
  }
  const ihdr = new Uint8Array(13), v = new DataView(ihdr.buffer);
  v.setUint32(0, w); v.setUint32(4, h); ihdr[8] = depth; ihdr[9] = ihdrType;
  const idat = zlibSync(raw, { level: w * h > 2e6 ? 6 : 9 });
  const parts = [Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10), chunk('IHDR', ihdr)];
  if (plte) parts.push(chunk('PLTE', plte));
  if (trns) parts.push(chunk('tRNS', trns));
  parts.push(chunk('IDAT', idat), chunk('IEND', new Uint8Array(0)));
  return new Blob(parts, { type: 'image/png' });
}
