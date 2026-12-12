// Builds an animated WebP: each frame is encoded by the browser as WebP, then the frames are joined into one animation file.
import { canvasToBlob } from './canvasToBlob.js';

export async function encodeAnimatedWebp(frames, quality) {
  const w = frames[0].canvas.width, h = frames[0].canvas.height, parts = [];
  const u24 = n => [n & 255, n >> 8 & 255, n >> 16 & 255], u32 = n => [n & 255, n >> 8 & 255, n >> 16 & 255, n >>> 24 & 255];
  const chunk = (tag, data) => { const pad = data.length & 1; const out = new Uint8Array(8 + data.length + pad); out.set([...tag].map(c => c.charCodeAt(0))); out.set(u32(data.length), 4); out.set(data, 8); return out; };
  let alpha = false;
  for (const { canvas, delay = 100 } of frames) {
    const b = new Uint8Array(await (await canvasToBlob(canvas, 'image/webp', quality)).arrayBuffer()), v = new DataView(b.buffer), body = [];
    for (let o = 12; o + 8 <= b.length; o += 8 + v.getUint32(o + 4, true) + (v.getUint32(o + 4, true) & 1)) {
      const tag = String.fromCharCode(...b.subarray(o, o + 4)), n = v.getUint32(o + 4, true);
      if (tag === 'ALPH' || tag === 'VP8 ' || tag === 'VP8L') body.push(b.subarray(o, o + 8 + n + (n & 1)));
      if (tag === 'ALPH' || (tag === 'VP8L' && b[o + 12] & 16)) alpha = true;
    }
    const head = [0, 0, 0, 0, 0, 0, ...u24(w - 1), ...u24(h - 1), ...u24(Math.min(delay, 0xffffff)), 2];
    const len = body.reduce((a, c) => a + c.length, 0), data = new Uint8Array(head.length + len);
    data.set(head); let p = head.length; for (const c of body) { data.set(c, p); p += c.length; }
    parts.push(chunk('ANMF', data));
  }
  const vp8x = chunk('VP8X', new Uint8Array([2 | (alpha ? 16 : 0), 0, 0, 0, ...u24(w - 1), ...u24(h - 1)]));
  const anim = chunk('ANIM', new Uint8Array([0, 0, 0, 0, 0, 0]));
  const size = 4 + vp8x.length + anim.length + parts.reduce((a, c) => a + c.length, 0);
  return new Blob([new Uint8Array([82, 73, 70, 70, ...u32(size), 87, 69, 66, 80]), vp8x, anim, ...parts], { type: 'image/webp' });
}
