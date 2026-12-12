// Guesses a file's real type from its first bytes (magic numbers), ignoring its name.
export function detectFileType(b) {
  const at = (off, hex) => hex.match(/../g).every((h, i) => b[off + i] === parseInt(h, 16));
  const ascii = (off, n) => String.fromCharCode(...b.slice(off, off + n));
  if (at(0, '89504e470d0a1a0a')) return { name: 'PNG image', exts: 'png' };
  if (at(0, 'ffd8ff')) return { name: 'JPEG image', exts: 'jpg jpeg jfif' };
  if (at(0, '47494638')) return { name: 'GIF image', exts: 'gif' };
  if (at(0, '52494646')) {
    const sub = ascii(8, 4);
    if (sub === 'WEBP') return { name: 'WebP image', exts: 'webp' };
    if (sub === 'WAVE') return { name: 'WAV audio', exts: 'wav' };
    if (sub === 'AVI ') return { name: 'AVI video', exts: 'avi' };
  }
  if (ascii(4, 4) === 'ftyp') {
    const brand = ascii(8, 4);
    if (/^(heic|heix|heim|heis|mif1|msf1)$/.test(brand)) return { name: 'HEIC image', exts: 'heic heif' };
    if (brand === 'avif') return { name: 'AVIF image', exts: 'avif' };
    if (brand === 'qt  ') return { name: 'QuickTime video', exts: 'mov' };
    if (brand.startsWith('M4A')) return { name: 'M4A audio', exts: 'm4a' };
    return { name: 'MP4 video', exts: 'mp4 m4v' };
  }
  if (at(0, '424d')) return { name: 'BMP image', exts: 'bmp' };
  if (at(0, '49492a00') || at(0, '4d4d002a')) return { name: 'TIFF image', exts: 'tif tiff' };
  if (at(0, '00000100')) return { name: 'ICO icon', exts: 'ico' };
  if (at(0, '25504446')) return { name: 'PDF document', exts: 'pdf' };
  if (at(0, '504b0304')) return { name: 'ZIP archive (also DOCX, XLSX, PPTX, EPUB, JAR)', exts: 'zip docx xlsx pptx epub jar apk odt ods odp' };
  if (at(0, '1f8b')) return { name: 'GZIP archive', exts: 'gz tgz' };
  if (at(0, '377abcaf271c')) return { name: '7-Zip archive', exts: '7z' };
  if (at(0, '526172211a07')) return { name: 'RAR archive', exts: 'rar' };
  if (at(0, '494433') || at(0, 'fffb') || at(0, 'fff3')) return { name: 'MP3 audio', exts: 'mp3' };
  if (at(0, '4f676753')) return { name: 'Ogg media', exts: 'ogg oga ogv opus' };
  if (at(0, '664c6143')) return { name: 'FLAC audio', exts: 'flac' };
  if (at(0, '774f4646')) return { name: 'WOFF font', exts: 'woff' };
  if (at(0, '774f4632')) return { name: 'WOFF2 font', exts: 'woff2' };
  if (at(0, '7f454c46')) return { name: 'Linux executable (ELF)', exts: '' };
  if (at(0, '4d5a')) return { name: 'Windows executable', exts: 'exe dll' };
  if (ascii(0, 15) === 'SQLite format 3') return { name: 'SQLite database', exts: 'sqlite db sqlite3' };
  if (b.length && !b.includes(0)) {
    if (/<svg[\s>]/i.test(ascii(0, b.length))) return { name: 'SVG image', exts: 'svg' };
    return { name: 'Text (no binary bytes found)', exts: '' };
  }
  return null;
}
