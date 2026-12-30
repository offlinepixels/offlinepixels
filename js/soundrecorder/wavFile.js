// Writes sound into a 16-bit mono WAV file. Turned down only if it would clip.
export function wavFile(data, rate) {
  const peak = data.reduce((top, v) => Math.max(top, Math.abs(v)), 0), scale = 32767 * (peak > 0.95 ? 0.95 / peak : 1);
  const file = new DataView(new ArrayBuffer(44 + data.length * 2));
  const text = (at, letters) => [...letters].forEach((c, i) => file.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF'); file.setUint32(4, 36 + data.length * 2, true); text(8, 'WAVEfmt ');
  file.setUint32(16, 16, true); file.setUint16(20, 1, true); file.setUint16(22, 1, true);
  file.setUint32(24, rate, true); file.setUint32(28, rate * 2, true); file.setUint16(32, 2, true); file.setUint16(34, 16, true);
  text(36, 'data'); file.setUint32(40, data.length * 2, true);
  data.forEach((v, i) => file.setInt16(44 + i * 2, Math.round(v * scale), true));
  return file;
}
