// Turns transfer progress into plain words with speed and time left ("2.4 MB/s, about 12 seconds left"), smoothed so the numbers do not jump around.
import { formatBytes } from './formatBytes.js';

export function rateText() {
  const start = performance.now(); let rate = 0, last = start, lastBytes = 0;
  return (done, total) => {
    const now = performance.now(), dt = (now - last) / 1000;
    if (dt >= 0.5) { const r = (done - lastBytes) / dt; rate = rate ? rate * 0.7 + r * 0.3 : r; last = now; lastBytes = done; }
    if (!rate && now - start > 300) rate = done / ((now - start) / 1000);
    if (!rate) return '';
    const left = (total - done) / rate, words = left < 1 ? 'almost done' : left < 60 ? `about ${Math.ceil(left)} seconds left` : `about ${Math.ceil(left / 60)} minutes left`;
    return `${formatBytes(rate)}/s, ${words}`;
  };
}
