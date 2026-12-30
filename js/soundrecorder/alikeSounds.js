// After teaching: which pairs of sounds are easily mistaken for each other.
// Each example is compared with all the others; pairs where the nearest one often has another name are returned, worst first.
import { soundGap } from './soundGap.js';

export function alikeSounds(sounds) {
  const mixed = {}, total = {};
  for (const one of sounds) {
    let gap = Infinity, name = one.drum;
    for (const other of sounds) if (other !== one) { const g = soundGap(one.print, other.print); if (g < gap) { gap = g; name = other.drum; } }
    total[one.drum] = (total[one.drum] || 0) + 1;
    if (name !== one.drum) { const pair = [one.drum, name].sort().join('+'); mixed[pair] = (mixed[pair] || 0) + 1; }
  }
  return Object.entries(mixed).map(([pair, n]) => { const [a, b] = pair.split('+'); return { a, b, share: n / (total[a] + total[b]) }; })
    .filter(p => p.share >= 0.15).sort((x, y) => y.share - x.share);
}
