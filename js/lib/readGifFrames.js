// Decodes the frames of a GIF (with frame disposal applied) into full-size canvases and their delays.
import { loadScript } from './loadScript.js';
import { rgbaToCanvas } from './rgbaToCanvas.js';

export async function readGifFrames(bytes, limit = Infinity) {
  const GifReader = await loadScript('/js/vendor/omggif.js', 'GifReader');
  const r = new GifReader(bytes), w = r.width, h = r.height, n = r.numFrames();
  const buf = new Uint8Array(w * h * 4), frames = [];
  for (let i = 0; i < Math.min(n, limit); i++) {
    const f = r.frameInfo(i), saved = f.disposal === 3 ? buf.slice() : null;
    r.decodeAndBlitFrameRGBA(i, buf);
    frames.push({ canvas: rgbaToCanvas(buf.slice(), w, h), delay: (f.delay || 10) * 10 });
    if (f.disposal === 2) for (let y = f.y; y < f.y + f.height; y++) buf.fill(0, (y * w + f.x) * 4, (y * w + f.x + f.width) * 4);
    if (saved) buf.set(saved);
  }
  return { frames, total: n };
}
