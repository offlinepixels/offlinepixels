// Writes one or more frames as a GIF (animated when there are several) with the vendored gifenc, keeping simple transparency.
import { GIFEncoder, quantize, applyPalette } from '../vendor/gifenc.esm.js';

export function encodeGif(frames) {
  const gif = GIFEncoder(), w = frames[0].canvas.width, h = frames[0].canvas.height;
  for (const { canvas, delay = 100 } of frames) {
    const data = canvas.getContext('2d').getImageData(0, 0, w, h).data;
    const palette = quantize(data, 256, { format: 'rgba4444', oneBitAlpha: true });
    const index = applyPalette(data, palette, 'rgba4444'), t = palette.findIndex(p => p[3] === 0);
    gif.writeFrame(index, w, h, { palette, delay, repeat: 0, transparent: t >= 0, transparentIndex: Math.max(0, t), dispose: t >= 0 ? 2 : -1 });
  }
  gif.finish();
  return new Blob([gif.bytes()], { type: 'image/gif' });
}
