// Reads all the sound in a file with the browser's audio engine (Web Audio), for browsers whose video decoder (WebCodecs) cannot read a sound format such as AAC. Some audio engines refuse a video file even when they know its sound, so the sound is first copied out on its own (no decoding needed), as an M4A and then as a plain AAC stream. It holds the whole sound in memory, so very long files are refused.
// Returns { duration, chunks(seconds) }: the sound from start to end, handed out a few seconds at a time.
import { openMediabunny } from './openMediabunny.js';

export async function decodeWholeAudio(file, { start = 0, end, sampleRate = 44100, maxSeconds = 3600 } = {}) {
  const mb = await openMediabunny();
  // The sound track copied as it is into a sound-only file, or null if it does not fit that kind of file.
  const soundOnly = async format => {
    const input = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });
    try {
      const output = new mb.Output({ format, target: new mb.BufferTarget() });
      const copy = await mb.Conversion.init({ input, output, showWarnings: false, video: { discard: true }, audio: {} });
      if (!copy.isValid || copy.discardedTracks.some(t => t.track.isAudioTrack())) return null;
      await copy.execute();
      return output.target.buffer;
    } catch { return null; } finally { input.dispose(); }
  };
  const tries = [() => soundOnly(new mb.Mp4OutputFormat()), () => soundOnly(new mb.AdtsOutputFormat()), () => file.arrayBuffer()];
  let all = null;
  for (const next of tries) {
    const bytes = await next();
    if (!bytes) continue;
    try { all = await new OfflineAudioContext(2, 1, sampleRate).decodeAudioData(bytes); break; } catch { /* try the next way */ }
  }
  // Browsers built without the licensed codecs (the browser inside VS Code, some Linux builds) cannot read AAC or H.264 at all.
  if (!all) throw new Error('This browser cannot read the sound in this file. Some built-in browsers (like the one in VS Code) leave out common sound formats; open this page in Chrome, Safari, Edge, or Firefox.');
  if (all.duration > maxSeconds) throw new Error(`This browser can only do sound up to ${Math.round(maxSeconds / 60)} minutes long. In Chrome or Edge there is no limit.`);
  const from = Math.floor(start * sampleRate), to = Math.min(all.length, end ? Math.ceil(end * sampleRate) : all.length);
  // MP3 and most players take at most two channels.
  const channels = Math.min(2, all.numberOfChannels), length = Math.max(1, to - from);
  const part = (a, b) => {
    const buf = new AudioBuffer({ length: b - a, numberOfChannels: channels, sampleRate });
    for (let c = 0; c < channels; c++) buf.copyToChannel(all.getChannelData(c).subarray(from + a, from + b), c);
    return buf;
  };
  return {
    duration: length / sampleRate,
    *chunks(seconds = 5) { const step = Math.round(seconds * sampleRate); for (let a = 0; a < length; a += step) yield part(a, Math.min(length, a + step)); },
  };
}
