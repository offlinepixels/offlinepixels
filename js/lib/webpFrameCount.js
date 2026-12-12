// Counts the frames in a WebP file by reading its chunks: 1 for a still image, more for an animation.
export function webpFrameCount(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), tag = o => String.fromCharCode(...bytes.subarray(o, o + 4));
  if (bytes.length < 16 || tag(0) !== 'RIFF' || tag(8) !== 'WEBP') return 1;
  let n = 0;
  for (let o = 12; o + 8 <= bytes.length; o += 8 + v.getUint32(o + 4, true) + (v.getUint32(o + 4, true) & 1)) if (tag(o) === 'ANMF') n++;
  return n || 1;
}
