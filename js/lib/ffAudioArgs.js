// Why: the ffmpeg settings for taking the sound out as MP3 or WAV (a part of it if asked, with song details), shared by the sound tools when they use the full engine.
export function ffAudioArgs({ as = 'mp3', bitrate = 192000, start = 0, end = 0, tags = {} } = {}) {
  const args = [];
  if (start > 0) args.push('-ss', String(start));
  if (end > 0) args.push('-to', String(end));
  args.push('-i', 'IN', '-map', '0:a:0', '-vn');
  if (as === 'wav') args.push('-c:a', 'pcm_s16le');
  else args.push('-c:a', 'libmp3lame', '-b:a', String(bitrate), '-id3v2_version', '3');
  for (const [k, v] of Object.entries(tags)) if (v) args.push('-metadata', `${k}=${v}`);
  args.push('OUT');
  return args;
}
