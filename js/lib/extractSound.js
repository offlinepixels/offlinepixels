// Takes the sound out of a video (or any audio file the browser can read) and saves it as an MP3 (with song details and a cover picture) or an uncompressed WAV, whole or a part. Browsers have no MP3 encoder of their own, so the vendored LAME based one is loaded only when needed.
// Returns { done, cancel }: done resolves to the file (a Blob); onProgress gets a share from 0 to 1.
import { openMediabunny } from './openMediabunny.js';
import { decodeWholeAudio } from './decodeWholeAudio.js';

export function extractSound(file, { as = 'mp3', bitrate = 192000, start, end, tags = {}, cover = null }, onProgress = () => {}) {
  const mp3 = as === 'mp3', codec = mp3 ? { codec: 'mp3', bitrate } : { codec: 'pcm-s16' }, type = mp3 ? 'audio/mpeg' : 'audio/wav';
  let conversion = null, stopped = false;
  const done = (async () => {
    const mb = await openMediabunny();
    if (mp3 && !(await mb.canEncodeAudio('mp3'))) {
      const { registerMp3Encoder } = await import(new URL('../vendor/mediabunny-mp3-encoder.min.mjs', import.meta.url).href);
      registerMp3Encoder();
    }
    const input = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });
    const output = new mb.Output({ format: mp3 ? new mb.Mp3OutputFormat() : new mb.WavOutputFormat(), target: new mb.BufferTarget() });
    // Keep what the file already says, then add what was typed; a cover picture replaces any old one.
    const withTags = old => {
      const t = { ...old, ...Object.fromEntries(Object.entries(tags).filter(([, v]) => v)) };
      delete t.raw;
      if (cover) t.images = [{ data: cover.data, mimeType: cover.type, kind: 'coverFront' }];
      return t;
    };
    const track = await input.getPrimaryAudioTrack();
    if (!track) throw new Error('There is no sound in this file.');
    // Browsers whose video decoder cannot read this sound (some cannot read AAC): read it with the audio engine instead.
    if (!(await track.canDecode())) {
      const old = await input.getMetadataTags().catch(() => ({}));
      input.dispose();
      const sound = await decodeWholeAudio(file, { start, end });
      const source = new mb.AudioBufferSource(codec);
      output.addAudioTrack(source); if (mp3) output.setMetadataTags(withTags(old));
      await output.start();
      let done = 0;
      for (const chunk of sound.chunks()) {
        if (stopped) { await output.cancel(); throw new Error('Stopped.'); }
        await source.add(chunk); done += chunk.duration; onProgress(Math.min(1, done / sound.duration));
      }
      await output.finalize();
      return new Blob([output.target.buffer], { type });
    }
    conversion = await mb.Conversion.init({
      input, output, showWarnings: false,
      video: { discard: true },
      audio: { ...codec, forceTranscode: true },
      trim: start || end ? { start: start || 0, end } : undefined,
      tags: mp3 ? withTags : undefined,
    });
    if (stopped) throw new Error('Stopped.');
    if (!conversion.isValid) throw new Error('The sound in this file cannot be read in this browser: ' + (conversion.discardedTracks.map(t => t.reason).join(', ') || 'unknown reason') + '.');
    conversion.onProgress = p => onProgress(p);
    await conversion.execute();
    return new Blob([output.target.buffer], { type });
  })();
  return { done, cancel: () => { stopped = true; return conversion?.cancel(); } };
}
