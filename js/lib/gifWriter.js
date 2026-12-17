// Builds an animated GIF one frame at a time with one shared palette: pixels that barely changed are left see-through so the frame before shows through, and frames where nothing changed just make the one on screen stay longer. Both keep GIFs made from video much smaller.
import { GIFEncoder, applyPalette } from '../vendor/gifenc.esm.js';

export function gifWriter({ palette, width, height, loop = true, keep = 16 }) {
  const gif = GIFEncoder(), clear = palette.length, colors = [...palette, [0, 0, 0]];
  const shown = new Uint8Array(width * height);
  let pending = null, frames = 0;
  // GIF delays are in hundredths of a second: rounding the start and end times, not each delay, keeps the speed right.
  const write = end => {
    const delay = Math.max(2, Math.round(end / 10) - Math.round(pending.at / 10)) * 10;
    gif.writeFrame(pending.index, width, height, frames
      ? { delay, transparent: true, transparentIndex: clear, dispose: 1 }
      : { palette: colors, delay, repeat: loop ? 0 : -1, dispose: 1 });
    frames++;
  };
  return {
    // rgba: the frame's pixels; at: when it shows, in milliseconds from the start.
    add(rgba, at) {
      const index = applyPalette(rgba, palette);
      if (!pending) shown.set(index);
      else {
        let changed = 0;
        for (let i = 0, j = 0; i < index.length; i++, j += 4) {
          // Same palette color as on screen, or close enough to it: leave it see-through.
          const c = colors[shown[i]];
          if (index[i] === shown[i] || Math.abs(rgba[j] - c[0]) + Math.abs(rgba[j + 1] - c[1]) + Math.abs(rgba[j + 2] - c[2]) <= keep) index[i] = clear;
          else { shown[i] = index[i]; changed++; }
        }
        if (!changed) return;
        write(at);
      }
      pending = { index, at };
    },
    get size() { return gif.bytesView().length; },
    finish(end) {
      if (pending) write(end);
      gif.finish();
      return new Blob([gif.bytes()], { type: 'image/gif' });
    },
  };
}
