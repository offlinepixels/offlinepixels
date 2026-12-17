// Makes an MP4 from a sound file and one picture (a canvas), for sites that only take video: the picture is encoded once as H.264 at a low frame rate, which costs almost nothing, and the sound becomes AAC, which every player knows.
// Returns { done, cancel }: done resolves to the MP4 (a Blob); onProgress gets a share from 0 to 1.
import { openMediabunny } from './openMediabunny.js';
import { decodeWholeAudio } from './decodeWholeAudio.js';

export function audioToVideo(file, canvas, { audioBitrate = 192000, fps = 5 } = {}, onProgress = () => {}) {
  let stopped = false;
  const done = (async () => {
    const mb = await openMediabunny();
    const input = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });
    try {
      const track = await input.getPrimaryAudioTrack();
      if (!track) throw new Error('There is no sound in this file.');
      // Browsers whose video decoder cannot read this sound (some cannot read AAC) use the audio engine instead.
      const sound = (await track.canDecode()) ? null : await decodeWholeAudio(file);
      const duration = sound ? sound.duration : await input.computeDuration();
      const vcodec = await mb.getFirstEncodableVideoCodec(['avc'], { width: canvas.width, height: canvas.height });
      const acodec = await mb.getFirstEncodableAudioCodec(['aac', 'opus'], { bitrate: audioBitrate, numberOfChannels: sound ? Math.min(2, track.numberOfChannels) : track.numberOfChannels, sampleRate: sound ? 44100 : track.sampleRate });
      if (!vcodec || !acodec) throw new Error('This browser cannot make MP4 files. Try a current Chrome, Edge, Safari, or Firefox.');
      const output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new mb.BufferTarget() });
      // A still picture: the frames between key frames cost a few bytes each, so a key frame every 10 seconds keeps long recordings small and seeking still quick.
      const video = new mb.CanvasSource(canvas, { codec: vcodec, bitrate: 1_500_000, keyFrameInterval: 10 });
      const audio = sound ? new mb.AudioBufferSource({ codec: acodec, bitrate: audioBitrate }) : new mb.AudioSampleSource({ codec: acodec, bitrate: audioBitrate });
      output.addVideoTrack(video, { frameRate: fps }); output.addAudioTrack(audio);
      await output.start();
      // Picture frames are added in step with the sound, so the two stay together in the file.
      let frame = 0;
      const framesUntil = async t => { for (; frame / fps < Math.min(t, duration) - 1e-6; frame++) await video.add(frame / fps, Math.min(1 / fps, duration - frame / fps)); };
      if (sound) {
        let at = 0;
        for (const chunk of sound.chunks()) {
          if (stopped) { await output.cancel(); throw new Error('Stopped.'); }
          at += chunk.duration; await framesUntil(at); await audio.add(chunk); onProgress(Math.min(1, at / duration));
        }
      } else for await (const sample of new mb.AudioSampleSink(track).samples()) {
        if (stopped) { sample.close(); await output.cancel(); throw new Error('Stopped.'); }
        await framesUntil(sample.timestamp + sample.duration);
        await audio.add(sample); sample.close();
        onProgress(Math.min(1, (sample.timestamp + sample.duration) / duration));
      }
      await framesUntil(duration);
      await output.finalize();
      return new Blob([output.target.buffer], { type: 'video/mp4' });
    } finally { input.dispose(); }
  })();
  return { done, cancel: () => { stopped = true; } };
}
