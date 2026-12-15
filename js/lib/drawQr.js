// Why: shows a transfer code as a QR code another device's camera can read. Tapping it fills the screen, which is easier to scan from across a desk.
import qrcode from '../vendor/qrcode.mjs';

export function drawQr(box, text) {
  const qr = qrcode(0, 'L');
  qr.addData(text, 'Byte'); qr.make();
  box.innerHTML = qr.createSvgTag({ scalable: true, margin: 2 });
  box.title = 'Tap to make it bigger';
  box.onclick = () => box.classList.toggle('big');
}
