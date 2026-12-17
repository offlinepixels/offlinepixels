// Puts a video into another container (MOV to MP4, MKV to MP4, MP4 to WebM). When the video and sound inside already suit the new format they are copied as they are, which takes seconds and loses nothing; otherwise, or when asked to play everywhere, they are re-encoded with the browser's own encoder.
// Returns { done, cancel }: done resolves to { blob, copied } (copied: nothing was re-encoded); onProgress gets a share from 0 to 1.
import { openMediabunny } from './openMediabunny.js';
import { fitsAsIs } from './fitsAsIs.js';

// The codecs to re-encode into, best first.
const SAFE = { mp4: { video: ['avc'], audio: ['aac', 'mp3'] }, webm: { video: ['vp9', 'vp8', 'av1'], audio: ['opus', 'vorbis'] } };

export function convertVideo(file, { format = 'mp4', everywhere = false, videoBitrate }, onProgress = () => {}) {
  let conversion = null, stopped = false;
  const done = (async () => {
    const mb = await openMediabunny();
    const input = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });
    const out = format === 'webm' ? new mb.WebMOutputFormat() : new mb.Mp4OutputFormat({ fastStart: 'in-memory' });
    const output = new mb.Output({ format: out, target: new mb.BufferTarget() });
    const video = await input.getPrimaryVideoTrack(), audio = await input.getPrimaryAudioTrack();
    const keepVideo = fitsAsIs(format, 'video', video?.codec, everywhere);
    const keepAudio = !audio || fitsAsIs(format, 'audio', audio.codec, everywhere);
    const vcodec = keepVideo ? null : await mb.getFirstEncodableVideoCodec(SAFE[format].video, { width: video.displayWidth, height: video.displayHeight });
    const acodec = keepAudio ? null : await mb.getFirstEncodableAudioCodec(SAFE[format].audio);
    if (!keepVideo && !vcodec) throw new Error(`This browser cannot make ${format === 'webm' ? 'WebM' : 'H.264'} video. Try a current Chrome, Edge, Safari, or Firefox.`);
    conversion = await mb.Conversion.init({
      input, output, showWarnings: false,
      video: keepVideo ? {} : { codec: vcodec, bitrate: videoBitrate || mb.QUALITY_HIGH, forceTranscode: true, keyFrameInterval: 4 },
      audio: keepAudio ? {} : acodec ? { codec: acodec, bitrate: 160000, forceTranscode: true } : { discard: true },
    });
    if (stopped) throw new Error('Stopped.');
    if (!conversion.isValid) throw new Error('This video cannot be converted in this browser: ' + (conversion.discardedTracks.map(t => t.reason).join(', ') || 'unknown reason') + '.');
    conversion.onProgress = p => onProgress(p);
    await conversion.execute();
    return { blob: new Blob([output.target.buffer], { type: format === 'webm' ? 'video/webm' : 'video/mp4' }), copied: keepVideo && keepAudio, lostSound: !!audio && !keepAudio && !acodec };
  })();
  return { done, cancel: () => { stopped = true; return conversion?.cancel(); } };
}
