// Cuts a part out of a video. A fast cut copies the video as it is (seconds, nothing lost) and starts at the key frame before the chosen start; an exact cut re-encodes the video so it starts on the chosen frame. The sound can be kept or left out.
// Returns { done, cancel }: done resolves to { blob, ext }; onProgress gets a share from 0 to 1.
import { openMediabunny } from './openMediabunny.js';
import { fitsAsIs } from './fitsAsIs.js';

export function trimVideo(file, { start, end, exact = false, sound = true, videoBitrate }, onProgress = () => {}) {
  let conversion = null, stopped = false;
  const done = (async () => {
    const mb = await openMediabunny();
    const input = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });
    const video = await input.getPrimaryVideoTrack(), audio = await input.getPrimaryAudioTrack();
    // MP4 when the video fits in it (or is re-encoded), WebM for VP8, VP9, and AV1 videos from WebM files.
    const webm = !exact && !fitsAsIs('mp4', 'video', video.codec) && fitsAsIs('webm', 'video', video.codec);
    const format = webm ? 'webm' : 'mp4', copyVideo = !exact && fitsAsIs(format, 'video', video.codec);
    const vcodec = copyVideo ? null : await mb.getFirstEncodableVideoCodec(['avc', 'vp9'], { width: video.displayWidth, height: video.displayHeight });
    if (!copyVideo && !vcodec) throw new Error('This browser cannot make video files. Try a current Chrome, Edge, Safari, or Firefox.');
    // The sound is copied when it fits; otherwise it is re-encoded (or left out if this browser cannot).
    const copyAudio = audio && fitsAsIs(format, 'audio', audio.codec);
    const acodec = sound && audio && !copyAudio ? await mb.getFirstEncodableAudioCodec(webm ? ['opus'] : ['aac', 'opus']) : null;
    const output = new mb.Output({ format: webm ? new mb.WebMOutputFormat() : new mb.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new mb.BufferTarget() });
    conversion = await mb.Conversion.init({
      input, output, showWarnings: false, trim: { start, end },
      video: copyVideo ? {} : { codec: vcodec, bitrate: videoBitrate || mb.QUALITY_HIGH, forceTranscode: true, keyFrameInterval: 2 },
      audio: !sound || !audio ? { discard: true } : copyAudio ? {} : acodec ? { codec: acodec, bitrate: 160000, forceTranscode: true } : { discard: true },
    });
    if (stopped) throw new Error('Stopped.');
    if (!conversion.isValid) throw new Error('This video cannot be cut in this browser: ' + (conversion.discardedTracks.map(t => t.reason).join(', ') || 'unknown reason') + '.');
    conversion.onProgress = p => onProgress(p);
    await conversion.execute();
    return { blob: new Blob([output.target.buffer], { type: webm ? 'video/webm' : 'video/mp4' }), ext: format };
  })();
  return { done, cancel: () => { stopped = true; return conversion?.cancel(); } };
}
