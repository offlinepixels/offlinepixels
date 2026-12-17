// Why: turns text into the grid of dark and light squares of a QR code; text is sent as UTF-8 so accents and other alphabets read back correctly on phones.
import qrcode from '../vendor/qrcode.mjs';

// level: L, M, Q, or H (how much of the code can be covered or damaged and still read: 7, 15, 25, or 30 percent).
export function qrMatrix(text, level = 'M') {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  const qr = qrcode(0, level);
  qr.addData(binary, 'Byte'); qr.make();
  const size = qr.getModuleCount();
  return { size, dark: (r, c) => r >= 0 && c >= 0 && r < size && c < size && qr.isDark(r, c) };
}
