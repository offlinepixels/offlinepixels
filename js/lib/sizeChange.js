// Why: shows at a glance whether a file got smaller or bigger: two bars (before and after, to scale) and a plain label like "82% smaller" or "6x bigger".
import { formatBytes } from './formatBytes.js';

export function sizeChange(before, after) {
  const ratio = after / before, max = Math.max(before, after);
  const kind = Math.abs(ratio - 1) < 0.01 ? 'same' : ratio < 1 ? 'down' : 'up';
  const label = kind === 'same' ? 'same size'
    : kind === 'down' ? `${Math.round((1 - ratio) * 100)}% smaller`
    : ratio < 2 ? `${Math.round((ratio - 1) * 100)}% bigger` : `${ratio < 10 ? ratio.toFixed(1).replace(/\.0$/, '') : Math.round(ratio)}x bigger`;
  const box = document.createElement('span');
  box.className = `sizechg ${kind}`;
  box.title = `Before ${formatBytes(before)}, after ${formatBytes(after)}`;
  const bars = document.createElement('span'); bars.className = 'bars'; bars.setAttribute('aria-hidden', 'true');
  for (const [cls, v] of [['was', before], ['now', after]]) {
    const b = document.createElement('i'); b.className = cls; b.style.width = `${Math.max(2, (v / max) * 100)}%`; bars.append(b);
  }
  const b = document.createElement('b'); b.textContent = label;
  box.append(bars, b);
  return box;
}
