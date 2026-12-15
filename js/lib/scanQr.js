// Why: reads a QR code with this device's camera; the picture stays on the device. Uses the browser's own reader when it has one, jsQR otherwise.
import { loadScript } from './loadScript.js';

export async function scanQr(box, stop) {
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
  const video = Object.assign(document.createElement('video'), { srcObject: stream, muted: true, playsInline: true });
  video.setAttribute('playsinline', ''); box.replaceChildren(video); box.hidden = false;
  try {
    await video.play();
    const native = 'BarcodeDetector' in window && (await BarcodeDetector.getSupportedFormats()).includes('qr_code');
    const detector = native ? new BarcodeDetector({ formats: ['qr_code'] }) : null;
    const jsQR = native ? null : await loadScript('/js/vendor/jsQR.js', 'jsQR');
    const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
    while (!stop.stopped) {
      await new Promise(r => setTimeout(r, 200));
      if (!video.videoWidth) continue;
      if (detector) { const [hit] = await detector.detect(video); if (hit) return hit.rawValue; continue; }
      const w = Math.min(720, video.videoWidth), h = Math.round(w * video.videoHeight / video.videoWidth);
      c.width = w; c.height = h; g.drawImage(video, 0, 0, w, h);
      const hit = jsQR(g.getImageData(0, 0, w, h).data, w, h);
      if (hit) return hit.data;
    }
    return '';
  } finally {
    stream.getTracks().forEach(t => t.stop()); box.replaceChildren(); box.hidden = true;
  }
}
