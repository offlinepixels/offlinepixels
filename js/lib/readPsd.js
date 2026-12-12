// Reads a Photoshop PSD or PSB: the merged image, and optionally each layer, as canvases (8 and 16 bit; RGB, grayscale, CMYK, indexed).
import { unzlibSync } from '../vendor/fflate.js';
import { rgbaToCanvas } from './rgbaToCanvas.js';

export function readPsd(bytes, withLayers) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), str = (o, n) => String.fromCharCode(...bytes.subarray(o, o + n));
  if (str(0, 4) !== '8BPS') throw new Error('This is not a PSD file');
  const psb = v.getUint16(4) === 2, nch = v.getUint16(12), H = v.getUint32(14), W = v.getUint32(18), depth = v.getUint16(22), mode = v.getUint16(24);
  if (depth !== 8 && depth !== 16) throw new Error(`${depth} bit PSD files are not supported. Save as 8 or 16 bit.`);
  if (![1, 2, 3, 4].includes(mode)) throw new Error('Only RGB, grayscale, CMYK, and indexed PSD files are supported');
  const len = o => (psb ? v.getUint32(o) * 2 ** 32 + v.getUint32(o + 4) : v.getUint32(o)), L = psb ? 8 : 4, bpc = depth / 8;
  let pos = 26; const cmLen = v.getUint32(pos), palette = bytes.subarray(pos + 4, pos + 4 + cmLen); pos += 4 + cmLen;
  pos += 4 + v.getUint32(pos);
  const lmStart = pos, lmLen = len(pos); pos += L;

  // Unpacks one channel (raw, PackBits RLE, or ZIP with or without prediction) into 8-bit samples.
  const channel = (comp, data, counts, w, h) => {
    const out = new Uint8Array(w * h), rowBytes = w * bpc;
    let raw;
    if (comp === 0) raw = data;
    else if (comp === 1) {
      raw = new Uint8Array(rowBytes * h); let p = 0, q = 0;
      for (let y = 0; y < h; y++) {
        const end = p + counts[y]; q = y * rowBytes;
        while (p < end) { const n = data[p++]; if (n < 128) { raw.set(data.subarray(p, p + n + 1), q); q += n + 1; p += n + 1; } else if (n > 128) { raw.fill(data[p++], q, q + 257 - n); q += 257 - n; } }
      }
    } else {
      raw = unzlibSync(data);
      if (comp === 3) for (let y = 0; y < h; y++) {
        if (bpc === 1) for (let x = 1; x < w; x++) raw[y * w + x] = (raw[y * w + x] + raw[y * w + x - 1]) & 255;
        else for (let x = 1; x < w; x++) { const o = (y * w + x) * 2, s = ((raw[o] << 8 | raw[o + 1]) + (raw[o - 2] << 8 | raw[o - 1])) & 65535; raw[o] = s >> 8; raw[o + 1] = s & 255; }
      }
    }
    for (let i = 0; i < w * h; i++) out[i] = raw[i * bpc];
    return out;
  };
  // Combines channels into RGBA following the color mode.
  const toRgba = (ch, w, h, alpha, opacity = 255) => {
    const px = new Uint8Array(w * h * 4);
    for (let i = 0; i < w * h; i++) {
      let r, g, b;
      if (mode === 3) [r, g, b] = [ch[0][i], ch[1][i], ch[2][i]];
      else if (mode === 1) r = g = b = ch[0][i];
      else if (mode === 2) { const k = ch[0][i]; [r, g, b] = [palette[k], palette[256 + k], palette[512 + k]]; }
      else { const k = ch[3] ? ch[3][i] : 255; [r, g, b] = [ch[0][i] * k / 255, ch[1][i] * k / 255, ch[2][i] * k / 255]; }
      px.set([r, g, b, (alpha ? alpha[i] : 255) * opacity / 255], i * 4);
    }
    return rgbaToCanvas(px, w, h);
  };
  const base = { 1: 1, 2: 1, 3: 3, 4: 4 }[mode];

  // Layers
  const layers = []; let mergedAlpha = false, count = 0;
  if (lmLen > 0) {
    const infoLen = len(pos);
    if (infoLen > 0) {
      let p = pos + L, n0 = v.getInt16(p); p += 2;
      mergedAlpha = n0 < 0; const nrec = Math.abs(n0);
      const recs = [];
      for (let i = 0; i < nrec; i++) {
        const top = v.getInt32(p), left = v.getInt32(p + 4), bottom = v.getInt32(p + 8), right = v.getInt32(p + 12), n = v.getUint16(p + 16); p += 18;
        const chans = []; for (let c = 0; c < n; c++) { chans.push({ id: v.getInt16(p), len: len(p + 2) }); p += 2 + L; }
        const opacity = bytes[p + 8], hidden = !!(bytes[p + 10] & 2), extra = v.getUint32(p + 12); p += 16;
        const end = p + extra; let q = p; q += 4 + v.getUint32(q); q += 4 + v.getUint32(q);
        let name = str(q + 1, bytes[q]); q += Math.ceil((1 + bytes[q]) / 4) * 4;
        let divider = 0;
        while (q + 12 <= end) {
          const key = str(q + 4, 4), big = psb && ['LMsk', 'Lr16', 'Lr32', 'Layr', 'Mt16', 'Mt32', 'Mtrn', 'Alph', 'FMsk', 'lnk2', 'FEid', 'FXid', 'PxSD'].includes(key);
          const kl = big ? len(q + 8) : v.getUint32(q + 8), d = q + (big ? 16 : 12);
          if (key === 'luni') { const c = v.getUint32(d); name = String.fromCharCode(...Array.from({ length: c }, (_, k) => v.getUint16(d + 4 + k * 2))); }
          if (key === 'lsct' || key === 'lsdk') divider = v.getUint32(d);
          q = d + kl;
        }
        recs.push({ top, left, w: right - left, h: bottom - top, chans, opacity, hidden, name: name.replace(/\0/g, ''), divider }); p = end;
      }
      count = recs.filter(r => r.w > 0 && r.h > 0 && !r.divider).length;
      for (const r of recs) {
        const ch = {};
        for (const c of r.chans) {
          const comp = v.getUint16(p), dims = c.id < -1 ? null : [r.w, r.h];
          if (withLayers && dims && r.w > 0 && r.h > 0 && !r.divider) {
            const tbl = comp === 1 ? Array.from({ length: r.h }, (_, y) => (psb ? v.getUint32(p + 2 + y * 4) : v.getUint16(p + 2 + y * 2))) : null;
            const start = p + 2 + (comp === 1 ? r.h * (psb ? 4 : 2) : 0);
            ch[c.id] = channel(comp, bytes.subarray(start, p + c.len), tbl, r.w, r.h);
          }
          p += c.len;
        }
        if (withLayers && r.w > 0 && r.h > 0 && !r.divider) layers.push({ canvas: toRgba([0, 1, 2, 3].map(k => ch[k]), r.w, r.h, ch[-1], r.opacity), label: r.name || `layer${layers.length + 1}`, hidden: r.hidden });
      }
    }
  }

  // Merged image
  pos = lmStart + L + lmLen;
  const comp = v.getUint16(pos); pos += 2;
  const use = Math.min(nch, base + (mergedAlpha ? 1 : 0)), ch = [];
  const counts = comp === 1 ? Array.from({ length: nch * H }, (_, k) => (psb ? v.getUint32(pos + k * 4) : v.getUint16(pos + k * 2))) : null;
  if (comp === 1) pos += nch * H * (psb ? 4 : 2);
  for (let c = 0; c < use; c++) {
    const size = comp === 1 ? counts.slice(c * H, (c + 1) * H).reduce((a, b) => a + b, 0) : W * H * bpc;
    ch.push(channel(comp, bytes.subarray(pos, pos + size), comp === 1 ? counts.slice(c * H, (c + 1) * H) : null, W, H)); pos += size;
  }
  const merged = toRgba(ch.slice(0, base), W, H, use > base ? ch[base] : null);
  return { merged, layers: layers.reverse(), count, width: W, height: H };
}
