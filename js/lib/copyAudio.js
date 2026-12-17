// Copies the sound out of a video exactly as it is (no re-encoding, nothing lost, takes a second), into the sound-only file that suits it: AAC as M4A, MP3 as MP3, Opus and Vorbis as OGG, FLAC as FLAC, plain PCM as WAV.
// Returns { done, cancel }: done resolves to { blob, ext }, or null when this sound has no sound-only file to go in; onProgress gets a share from 0 to 1.
import { openMediabunny } from './openMediabunny.js';

// Which sound-only file each codec goes in: [format, file ending, file type].
const HOMES = { aac: ['Mp4OutputFormat', 'm4a', 'audio/mp4'], mp3: ['Mp3OutputFormat', 'mp3', 'audio/mpeg'], opus: ['OggOutputFormat', 'ogg', 'audio/ogg'], vorbis: ['OggOutputFormat', 'ogg', 'audio/ogg'], flac: ['FlacOutputFormat', 'flac', 'audio/flac'], 'pcm-s16': ['WavOutputFormat', 'wav', 'audio/wav'], 'pcm-s24': ['WavOutputFormat', 'wav', 'audio/wav'], 'pcm-f32': ['WavOutputFormat', 'wav', 'audio/wav'], 'pcm-u8': ['WavOutputFormat', 'wav', 'audio/wav'] };

export function copyAudio(file, { start, end } = {}, onProgress = () => {}) {
  let conversion = null, stopped = false;
  const done = (async () => {
    const mb = await openMediabunny();
    const input = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });
    const track = await input.getPrimaryAudioTrack();
    if (!track) throw new Error('There is no sound in this file.');
    const home = HOMES[track.codec];
    if (!home) return null;
    const output = new mb.Output({ format: new mb[home[0]](), target: new mb.BufferTarget() });
    conversion = await mb.Conversion.init({ input, output, showWarnings: false, video: { discard: true }, audio: {}, trim: start || end ? { start: start || 0, end } : undefined });
    if (stopped) throw new Error('Stopped.');
    if (!conversion.isValid || conversion.discardedTracks.some(t => t.track.isAudioTrack())) return null;
    conversion.onProgress = p => onProgress(p);
    await conversion.execute();
    return { blob: new Blob([output.target.buffer], { type: home[2] }), ext: home[1] };
  })();
  return { done, cancel: () => { stopped = true; return conversion?.cancel(); } };
}
