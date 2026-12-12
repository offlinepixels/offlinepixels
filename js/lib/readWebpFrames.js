// Decodes the frames of an animated WebP with the browser's ImageDecoder (Chrome, Edge, Firefox); returns null where it is missing.
import { newCanvas } from './newCanvas.js';

export async function readWebpFrames(bytes, limit = Infinity) {
  if (!('ImageDecoder' in window)) return null;
  const dec = new ImageDecoder({ data: bytes, type: 'image/webp' });
  await dec.tracks.ready;
  const total = dec.tracks.selectedTrack.frameCount, frames = [];
  for (let i = 0; i < Math.min(total, limit); i++) {
    const { image } = await dec.decode({ frameIndex: i });
    frames.push({ canvas: newCanvas(image.displayWidth, image.displayHeight, image), delay: Math.round((image.duration || 100000) / 1000) });
    image.close();
  }
  dec.close();
  return { frames, total };
}
