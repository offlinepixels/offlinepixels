// Re-encodes a video with the browser's own encoder (WebCodecs) at a chosen picture size, frame rate, and bitrate, so the file gets smaller. H.264 in MP4 where the browser can make it (plays everywhere), else VP9 in WebM.
// Returns { done, cancel }: done resolves to the new file (a Blob); onProgress gets a share from 0 to 1.
import { openMediabunny } from './openMediabunny.js';

export function compressVideo(file, { width, height, fps, videoBitrate, audioBitrate }, onProgress = () => {}) {
  let conversion = null, stopped = false;
  const done = (async () => {
    const mb = await openMediabunny();
    const vcodec = await mb.getFirstEncodableVideoCodec(['avc', 'vp9', 'av1'], { width, height, bitrate: videoBitrate });
    if (!vcodec) throw new Error('This browser cannot make video files. Try a current Chrome, Edge, Safari, or Firefox.');
    const mp4 = vcodec === 'avc', acodec = audioBitrate ? await mb.getFirstEncodableAudioCodec(mp4 ? ['aac', 'opus'] : ['opus', 'vorbis'], { bitrate: audioBitrate }) : null;
    const input = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });
    // A browser that cannot read the sound (some cannot read AAC) copies it as it is instead of dropping it.
    const sound = await input.getPrimaryAudioTrack(), copySound = !!acodec && !!sound && !(await sound.canDecode()) && mp4 && ['aac', 'mp3', 'opus'].includes(sound.codec);
    const output = new mb.Output({ format: mp4 ? new mb.Mp4OutputFormat({ fastStart: 'in-memory' }) : new mb.WebMOutputFormat(), target: new mb.BufferTarget() });
    conversion = await mb.Conversion.init({
      input, output, showWarnings: false,
      video: { width, height, fit: 'fill', frameRate: fps || undefined, codec: vcodec, bitrate: videoBitrate, forceTranscode: true, keyFrameInterval: 4 },
      audio: copySound ? {} : acodec ? { codec: acodec, bitrate: audioBitrate, forceTranscode: true } : { discard: true },
    });
    if (stopped) throw new Error('Stopped.');
    if (!conversion.isValid) throw new Error('This video cannot be converted in this browser: ' + (conversion.discardedTracks.map(t => t.reason).join(', ') || 'unknown reason') + '.');
    conversion.onProgress = p => onProgress(p);
    await conversion.execute();
    return new Blob([output.target.buffer], { type: mp4 ? 'video/mp4' : 'video/webm' });
  })();
  return { done, cancel: () => { stopped = true; return conversion?.cancel(); } };
}
