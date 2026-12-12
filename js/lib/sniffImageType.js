// Works out an image's real format from its first bytes (falling back to the file name), as a key like "png" or "psd".
export function sniffImageType(b, name = '') {
  const at = (o, ...xs) => xs.every((x, i) => b[o + i] === x), s = (o, n) => String.fromCharCode(...b.subarray(o, o + n));
  if (at(0, 0x89, 0x50, 0x4e, 0x47)) return 'png';
  if (at(0, 0xff, 0xd8, 0xff)) return 'jpeg';
  if (s(0, 4) === 'GIF8') return 'gif';
  if (s(0, 4) === 'RIFF' && s(8, 4) === 'WEBP') return 'webp';
  if (s(0, 2) === 'BM') return 'bmp';
  if (at(0, 0x49, 0x49, 0x2a, 0) || at(0, 0x4d, 0x4d, 0, 0x2a)) return 'tiff';
  if (at(0, 0, 0, 1, 0)) return 'ico';
  if (s(0, 4) === '8BPS') return 'psd';
  if (s(4, 4) === 'ftyp') return /^avi[fs]/.test(s(8, 4)) ? 'avif' : 'heic';
  if (/<svg[\s>]/i.test(s(0, Math.min(b.length, 1024)))) return 'svg';
  const ext = (name.match(/\.(\w+)$/) || [])[1]?.toLowerCase();
  return { jpg: 'jpeg', jpeg: 'jpeg', tif: 'tiff', heif: 'heic', psb: 'psd' }[ext] || ext || '';
}
