// Handwriting fonts that come with Windows, macOS, iOS, and Android, to type a signature with; only the ones this device has are offered, since nothing is downloaded.
const FONTS = ['Snell Roundhand', 'Segoe Script', 'Brush Script MT', 'Bradley Hand', 'Savoye LET', 'Ink Free', 'Lucida Handwriting', 'Apple Chancery', 'Zapfino', 'Freestyle Script', 'Dancing Script'];

// A font is on the device when text in it measures differently from the fallback fonts.
export function signatureFonts() {
  const ctx = document.createElement('canvas').getContext('2d'), probe = 'Jaqueline Wolfgang 1234';
  const width = font => { ctx.font = font; return ctx.measureText(probe).width; };
  const has = name => ['monospace', 'serif', 'sans-serif'].some(base => width(`40px "${name}", ${base}`) !== width(`40px ${base}`));
  return [...FONTS.filter(has), 'cursive'];
}
