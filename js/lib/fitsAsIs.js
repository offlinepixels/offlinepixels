// Says whether a video or sound codec can be copied into a format as it is, so the converter page and the converter agree on when a video is copied (seconds, nothing lost) and when it is re-encoded.
// everywhere: only codecs almost every player knows (H.264 and AAC in MP4).
const HOLDS = { mp4: { video: ['avc', 'hevc', 'vp9', 'av1'], audio: ['aac', 'opus', 'mp3', 'flac', 'vorbis'] }, webm: { video: ['vp8', 'vp9', 'av1'], audio: ['opus', 'vorbis'] } };
const SAFE = { mp4: { video: ['avc'], audio: ['aac', 'mp3'] }, webm: { video: ['vp9', 'vp8', 'av1'], audio: ['opus', 'vorbis'] } };

export function fitsAsIs(format, kind, codec, everywhere = false) {
  return HOLDS[format][kind].includes(codec) && (!everywhere || SAFE[format][kind].includes(codec));
}
