// Reads what is inside a video file without playing it: length, picture size (as shown, after any rotation), frame rate, bitrates, and codecs.
import { openMediabunny } from './openMediabunny.js';

export async function videoInfo(file) {
  const mb = await openMediabunny();
  const input = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });
  try {
    const video = await input.getPrimaryVideoTrack(), audio = await input.getPrimaryAudioTrack();
    if (!video) throw new Error('No video found in this file.');
    const duration = await input.computeDuration(), stats = await video.computePacketStats(150);
    const audioStats = audio ? await audio.computePacketStats(150) : null;
    return {
      duration, width: video.displayWidth, height: video.displayHeight,
      fps: Math.round((stats.averagePacketRate || 30) * 100) / 100,
      videoBitrate: stats.averageBitrate || file.size * 8 / Math.max(1, duration),
      audioBitrate: audioStats?.averageBitrate || 0, hasAudio: !!audio,
      videoCodec: video.codec, audioCodec: audio?.codec || null,
      canDecode: await video.canDecode(),
    };
  } finally { input.dispose(); }
}
