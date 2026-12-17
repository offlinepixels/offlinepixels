// Reads the sound inside a video or audio file without playing it: length, channels, sample rate, bitrate, codec, and whether this browser can read it.
import { openMediabunny } from './openMediabunny.js';

export async function audioInfo(file) {
  const mb = await openMediabunny();
  const input = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });
  try {
    const audio = await input.getPrimaryAudioTrack(), video = await input.getPrimaryVideoTrack();
    const duration = await input.computeDuration();
    if (!audio) return { duration, hasAudio: false, hasVideo: !!video };
    const stats = await audio.computePacketStats(200);
    return {
      duration, hasAudio: true, hasVideo: !!video, codec: audio.codec,
      channels: audio.numberOfChannels, sampleRate: audio.sampleRate,
      bitrate: stats.averageBitrate || 0, canDecode: await audio.canDecode(),
      tags: await input.getMetadataTags().catch(() => ({})),
    };
  } finally { input.dispose(); }
}
