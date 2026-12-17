// Hands out a video's frames at chosen times as canvases of a chosen size, decoded by the browser (WebCodecs) through Mediabunny, so a tool can turn them into something else one at a time.
import { openMediabunny } from './openMediabunny.js';

export async function* videoFrames(file, { width, height, times }) {
  const mb = await openMediabunny();
  const input = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });
  try {
    const track = await input.getPrimaryVideoTrack();
    // Two canvases take turns, so each frame stays whole while the caller reads it.
    const sink = new mb.CanvasSink(track, { width, height, fit: 'fill', poolSize: 2 });
    let i = 0;
    for await (const frame of sink.canvasesAtTimestamps(times)) { if (frame) yield { canvas: frame.canvas, time: times[i] }; i++; }
  } finally { input.dispose(); }
}
