// Why: finds and reads a QR code in a picture on this device (a screenshot, a photo of a poster); uses the browser's own reader when it has one, jsQR otherwise, and tries a few sizes because small or huge codes read better scaled.
import { loadScript } from './loadScript.js';
import { newCanvas } from './newCanvas.js';

export async function readQrImage(img) {
  const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
  if ('BarcodeDetector' in window) try {
    if ((await BarcodeDetector.getSupportedFormats()).includes('qr_code')) {
      const [hit] = await new BarcodeDetector({ formats: ['qr_code'] }).detect(img);
      if (hit) return hit.rawValue;
    }
  } catch { /* fall back to jsQR */ }
  const jsQR = await loadScript('/js/vendor/jsQR.js', 'jsQR');
  for (const long of [1000, 600, 1600, 400]) {
    const s = Math.min(1, long / Math.max(w, h)) || 1, c = newCanvas(Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s)));
    const g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    const hit = jsQR(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: 'attemptBoth' });
    if (hit) return hit.data;
    if (s === 1 && long > Math.max(w, h)) break;
  }
  return null;
}
