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
  if (at(0, '504b0304')) {
    // The first name stored in the ZIP tells Office files, EPUB books, and OpenDocument files apart from a plain ZIP.
    const first = ascii(30, Math.min(b[26] | (b[27] << 8), 60)), rest = ascii(30, Math.min(b.length - 30, 400));
    if (first === 'mimetype' && rest.includes('application/epub+zip')) return { name: 'EPUB e-book', exts: 'epub' };
    if (first === 'mimetype' && rest.includes('opendocument.text')) return { name: 'OpenDocument text', exts: 'odt' };
    if (first === 'mimetype' && rest.includes('opendocument.spreadsheet')) return { name: 'OpenDocument spreadsheet', exts: 'ods' };
    if (first === 'mimetype' && rest.includes('opendocument.presentation')) return { name: 'OpenDocument presentation', exts: 'odp' };
    if (/^word\//.test(first)) return { name: 'Word document', exts: 'docx docm' };
    if (/^xl\//.test(first)) return { name: 'Excel spreadsheet', exts: 'xlsx xlsm' };
    if (/^ppt\//.test(first)) return { name: 'PowerPoint presentation', exts: 'pptx pptm' };
    if (/^META-INF\//.test(first)) return { name: 'Java or Android package (a ZIP)', exts: 'jar apk zip' };
    if (first === '[Content_Types].xml') return { name: 'Microsoft Office file (a ZIP)', exts: 'docx xlsx pptx' };
    return { name: 'ZIP archive', exts: 'zip' };
  }
  if (at(0, 'd0cf11e0a1b11ae1')) return { name: 'Older Microsoft Office file (DOC, XLS, PPT, MSG)', exts: 'doc xls ppt msg' };
  if (at(0, '38425053')) return { name: 'Photoshop image (PSD)', exts: 'psd' };
  if (at(0, '1a45dfa3')) return { name: 'WebM or Matroska video', exts: 'webm mkv mka' };
  if (at(0, '4d546864')) return { name: 'MIDI music', exts: 'mid midi' };
  if (at(0, '00010000') || at(0, '74727565')) return { name: 'TrueType font', exts: 'ttf' };
  if (at(0, '4f54544f')) return { name: 'OpenType font', exts: 'otf' };
  if (at(0, '0061736d')) return { name: 'WebAssembly module', exts: 'wasm' };
  if (at(0, '69636e73')) return { name: 'Apple icon (ICNS)', exts: 'icns' };
  if (at(0, '425a68')) return { name: 'BZIP2 archive', exts: 'bz2' };
  if (at(0, 'fd377a585a00')) return { name: 'XZ archive', exts: 'xz' };
  if (at(0, '7b5c727466')) return { name: 'Rich Text document', exts: 'rtf' };
  if (at(0, 'cafebabe')) return { name: 'Java class or macOS program', exts: 'class' };
  if (at(0, 'cffaedfe') || at(0, 'cefaedfe')) return { name: 'macOS program', exts: '' };
  if (at(0, '0000000c6a5020200d0a870a')) return { name: 'JPEG 2000 image', exts: 'jp2' };
  if (at(0, 'ff0a') || at(0, '0000000c4a584c200d0a870a')) return { name: 'JPEG XL image', exts: 'jxl' };
  if (at(0, '1f8b')) return { name: 'GZIP archive', exts: 'gz tgz' };
  if (at(0, '377abcaf271c')) return { name: '7-Zip archive', exts: '7z' };
  if (at(0, '526172211a07')) return { name: 'RAR archive', exts: 'rar' };
  if (at(0, '494433') || at(0, 'fffb') || at(0, 'fff3') || at(0, 'fff2')) return { name: 'MP3 audio', exts: 'mp3' };
  if (at(0, 'fff1') || at(0, 'fff9')) return { name: 'AAC audio', exts: 'aac' };
  if (at(0, '4f676753')) return { name: 'Ogg media', exts: 'ogg oga ogv opus' };
  if (at(0, '664c6143')) return { name: 'FLAC audio', exts: 'flac' };
  if (at(0, '774f4646')) return { name: 'WOFF font', exts: 'woff' };
  if (at(0, '774f4632')) return { name: 'WOFF2 font', exts: 'woff2' };
  if (at(0, '7f454c46')) return { name: 'Linux executable (ELF)', exts: '' };
  if (at(0, '4d5a')) return { name: 'Windows executable', exts: 'exe dll' };
  if (ascii(0, 15) === 'SQLite format 3') return { name: 'SQLite database', exts: 'sqlite db sqlite3' };
  // Plain text: valid UTF-8 (the last 3 bytes may be a cut letter) with almost no control characters.
  let t = null;
  if (b.length && !b.includes(0)) try { t = new TextDecoder('utf-8', { fatal: true }).decode(b.length > 4 ? b.slice(0, b.length - 3) : b); } catch { t = null; }
  if (t && (t.match(/[\x00-\x08\x0e-\x1f\x7f]/g) || []).length <= t.length / 100) {
    t = t.replace(/^\uFEFF/, '');
    // The start of the text hints at the kind.
    const head = t.trimStart().slice(0, 300);
    if (/<svg[\s>]/i.test(t)) return { name: 'SVG image', exts: 'svg' };
    if (/^<!doctype html|^<html[\s>]/i.test(head)) return { name: 'HTML web page', exts: 'html htm' };
    if (/^<\?xml/i.test(head)) return { name: 'XML document', exts: 'xml plist gpx kml rss' };
    if (/^%!PS/.test(head)) return { name: 'PostScript document', exts: 'ps eps' };
    if (/^BEGIN:VCARD/i.test(head)) return { name: 'Contact card (vCard)', exts: 'vcf' };
    if (/^BEGIN:VCALENDAR/i.test(head)) return { name: 'Calendar event (iCalendar)', exts: 'ics' };
    if (/^#!/.test(head)) return { name: 'Script (plain text)', exts: '' };
    if (/^[[{]/.test(head) && /^[[{]\s*("|\]|\}|\[|\{|-?\d|true|false|null)/.test(head)) return { name: 'JSON data', exts: 'json geojson' };
    const lines = t.split(/\r?\n/).filter(Boolean).slice(0, 5);
    if (lines.length > 1 && [',', ';', '\t'].some(c => { const n = lines[0].split(c).length; return n > 2 && lines.every(l => l.split(c).length === n); })) return { name: 'Table data (CSV or TSV)', exts: 'csv tsv txt' };
    return { name: 'Plain text', exts: '' };
  }
  return null;
}
