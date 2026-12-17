// Finds the key frame at or before a time in a video. A cut that copies the video (no re-encoding) can only start on one, so the page can say exactly where a fast cut will begin.
import { openMediabunny } from './openMediabunny.js';

export async function keyFrameBefore(file, time) {
  const mb = await openMediabunny();
  const input = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });
  try {
    const track = await input.getPrimaryVideoTrack();
    const first = await track.getFirstTimestamp();
    const key = await new mb.EncodedPacketSink(track).getKeyPacket(first + time, { metadataOnly: true });
    return key ? Math.max(0, key.timestamp - first) : 0;
  } finally { input.dispose(); }
}
