// Why: the ffmpeg settings for an MP4 (H.264 and AAC) that plays everywhere, shared by the video tools when they use the full engine; size, frame rate, and quality in, command line out.
// short: largest short side in pixels (never made bigger); crf: quality (lower is better) or videoBitrate in bits per second; audioBitrate 0 drops the sound.
export function ffVideoArgs({ short = 0, fps = 0, crf = 23, videoBitrate = 0, audioBitrate = 128000, start = 0, end = 0 } = {}) {
  const args = [];
  if (start > 0) args.push('-ss', String(start));
  if (end > 0) args.push('-to', String(end));
  args.push('-i', 'IN', '-map', '0:v:0', '-map', '0:a:0?');
  const scale = short ? `scale='if(gt(iw,ih),-2,min(iw,${short}))':'if(gt(iw,ih),min(ih,${short}),-2)',` : '';
  args.push('-vf', `${scale}scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p`);
  if (fps) args.push('-r', String(fps));
  args.push('-c:v', 'libx264', '-preset', 'veryfast');
  if (videoBitrate) args.push('-b:v', String(Math.round(videoBitrate)), '-maxrate', String(Math.round(videoBitrate * 1.5)), '-bufsize', String(Math.round(videoBitrate * 2)));
  else args.push('-crf', String(crf));
  if (audioBitrate) args.push('-c:a', 'aac', '-b:a', String(audioBitrate)); else args.push('-an');
  args.push('-movflags', '+faststart', 'OUT');
  return args;
}
